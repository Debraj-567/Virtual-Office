# Virtual Office — System Design

**Author:** Staff/Principal Architect review
**Audience:** CTO / engineering leadership
**Status:** v1.0 design baseline

---

## 1. Requirements Recap & Explicit Assumptions

### 1.1 Functional requirements (restated)

| # | Requirement | Interpretation |
|---|---|---|
| F1 | Spatial avatar movement | 2D tile/vector map per "floor"; client sends position deltas; server rebroadcasts to spatially-nearby peers only. |
| F2 | Proximity audio/video | WebRTC media session auto-negotiated as avatars enter a configurable radius; volume attenuates with distance; session torn down on exit. |
| F3 | Bookable/instant meeting rooms | First-class room object, independent of map coordinates, with scheduling, ad-hoc start, and screen share. |
| F4 | Server-side recording + retention | Composited or per-track recording, written to object storage, deleted per org-configured retention policy. |
| F5 | Team chat | Channels (public/private), DMs, threads, reactions, attachments, full-text search. |
| F6 | Collaborative whiteboard/docs | Multi-user concurrent editing with low-latency merge and offline tolerance. |
| F7 | Presence/status | Online/away/in-meeting/DND, driven by idle detection, calendar events, and explicit user override. |
| F8 | Calendar integration | Two-way sync with Google Calendar and Microsoft Graph; desk/room booking surfaced as calendar-aware availability. |
| F9 | Org/user mgmt, RBAC, admin console | Multi-tenant org model, role-based permissions, usage analytics dashboard. |
| F10 | Notifications | In-app (WS push), email (transactional), and Web Push (service worker). |

### 1.2 Non-functional requirements (restated)

| # | Requirement | Design implication |
|---|---|---|
| N1 | 10–50 users on a single 16 vCPU/64GB VPS; scale path to 1,000+ nodes without rewrite | Every stateful component must be horizontally shardable or replaceable by a clustered equivalent using the *same* client protocol/API surface. |
| N2 | Glass-to-glass A/V < 150ms same region; chat/presence p95 < 200ms | Rules out store-and-forward media relays (MCU transcode adds 150–300ms); favors SFU pass-through and an in-memory pub/sub for signaling. |
| N3 | 99.5% single-node → 99.9% documented path | 99.5% ≈ 3.6h downtime/month — acceptable for single-node with fast automated restart; 99.9% requires eliminating the single points of failure (Section 7). |
| N4 | No proprietary/managed SaaS for core video, chat, storage | Open-source, self-hostable components only: LiveKit/mediasoup (media), NATS/Postgres/Redis (state), MinIO (object storage). Calendar integration is the one necessary external dependency (Google/Microsoft APIs), but it's an *integration*, not a core-path dependency — the app functions with calendar sync degraded. |
| N5 | TLS everywhere, OIDC/MFA, RBAC, encrypted secrets/backups, GDPR export/delete | Addressed holistically in Section 9. |
| N6 | Zero-downtime deploys, full observability, <10 min commit-to-prod | k3s rolling deploys + GitOps pipeline (Section 3.8). |

### 1.3 Explicit assumptions (brief is ambiguous here)

| Area | Assumption | Rationale |
|---|---|---|
| Message retention | Chat messages retained indefinitely by default, org admin can set 30/90/365-day auto-purge; audit log retained 1 year minimum (compliance). | No retention figure given; indefinite default matches Slack-like expectation, admin override covers compliance-sensitive orgs. |
| Recording default | **Off by default**, opt-in per meeting, host-initiated; org admin can force always-on for compliance. | Avoids consent/legal exposure by default; matches Zoom/Meet convention. |
| Recording retention | 90 days default, configurable per org, hard-deleted (not soft) after expiry including from backups within 1 backup cycle. | Matches the 90-day figure used in capacity estimation; balances storage cost vs. utility. |
| Proximity-zone density | Soft cap of **8 simultaneous audio/video peers per avatar** (nearest-N, not all-in-radius); beyond that, avatars still see position/text but audio degrades gracefully to "too crowded, move to a room". | Prevents O(n) media fan-out per user in a packed zone (open-plan "town hall" scenario); matches human cognitive limit for parallel conversation anyway. |
| Map size/topology | Single org = 1 to a few "floors" (maps), each a bounded 2D grid (e.g., 100×100 tiles), partitioned into a coarse spatial grid (Section 6.1) for O(1) neighbor lookup. | Not specified in brief; bounded map is required for any spatial index to work. |
| Screen share | Treated as a second WebRTC video track (higher bitrate, content-hint "detail"), not a separate subsystem. | Standard WebRTC pattern, avoids inventing a parallel pipeline. |
| Whiteboard vs. docs | Whiteboard = CRDT over a scene graph (shapes/strokes); Docs = CRDT over rich text (Yjs-style). Same CRDT engine, different schemas. | Brief lists them together; unifying the merge engine avoids maintaining two conflict-resolution systems. |
| Idle detection | Client-side (mouse/keyboard/focus) reported at ≥30s granularity; 5 min idle → "away"; explicit "in-meeting" is authoritative and overrides idle. | Industry-standard idle thresholds (Slack/Teams use similar). |
| Org size ceiling on single node | Single VPS tier assumes **one org** or a handful of small orgs sharing the box; true multi-tenant SaaS-scale isolation is a Tier-3+ concern. | Brief's 10–50 users reads as one company's office, not a multi-tenant SaaS launch. |
| Desk booking | Modeled as a "bookable resource" identical in schema to a meeting room (capacity=1, type=desk), reusing the room-booking engine rather than a bespoke subsystem. | Keeps one booking code path. |

---

## 2. Capacity Estimation

All math shown; figures are deliberately conservative (worst-case-leaning) so the "fits with headroom" conclusion is defensible.

### 2.1 WebRTC audio/video load at 50 users

Assumptions: SFU architecture (no transcoding in the common case), avatar audio always on when in proximity, avatar video optional (assume 60% of users keep camera on), meeting-room usage overlaps with spatial usage (worst case: everyone is either in the open floor or in rooms simultaneously — we size for the floor case since it has the higher fan-out risk).

| Stream | Bitrate |
|---|---|
| Opus audio (voice) | 32 kbps |
| Avatar video (small tile, VP8/H.264 simulcast low layer) | 250 kbps |
| Meeting-room video (main speaker, higher res) | 500 kbps |
| Screen share (content-hint detail, 1080p15) | 1,500 kbps |

**Publish (upstream to SFU), 50 users, 60% cam-on:**
- Audio: 50 × 32 kbps = 1.6 Mbps
- Video: 30 × 250 kbps = 7.5 Mbps
- **Upstream total ≈ 9.1 Mbps**

**Subscribe (downstream fan-out), capped at nearest-8 neighbors per user, average realistic crowding of 4 concurrent neighbors (per the proximity-cap assumption in §1.3):**
- Per user downstream: 4 × (32 + 250) kbps ≈ 1.13 Mbps
- 50 users × 1.13 Mbps ≈ **56.5 Mbps** SFU egress

**Worst-case burst** (one crowded "town hall" zone hits the 8-peer cap for all 50 users simultaneously — unrealistic but useful as ceiling):
- 50 × 8 × 282 kbps ≈ **113 Mbps** egress

**Meeting rooms with screen share** (assume up to 2 concurrent rooms, 8 people each, 1 screen share each):
- Per room: 8×500kbps (video, worst case all cams on) + 1,500 kbps (share) + 8×32kbps (audio) = 4 + 1.5 + 0.256 ≈ 5.76 Mbps publish; egress ≈ 8× that fan-out to 7 peers each ≈ 40 Mbps/room → 80 Mbps for 2 rooms.

**Combined realistic peak (floor + 2 meeting rooms): ≈ 56.5 + 80 ≈ 137 Mbps egress, ~15 Mbps ingress.** A 1 Gbps NIC (standard on modern VPS) has >7x headroom; the binding constraint is CPU for packet forwarding, not bandwidth (see §2.6).

**SFU fan-out multiplier**: defined as egress/ingress. At realistic average: 56.5/9.1 ≈ **6.2x**. At worst-case cap: 113/9.1 ≈ **12.4x**. This is the number that must stay bounded as user count grows — it's a function of the neighbor cap (8), not of total user count, which is *why* the nearest-N cap is the core scalability lever (Section 6.1).

### 2.2 Chat messages/sec at peak

50 users, assume a Slack-like burst pattern: 20% of users actively typing during a "peak minute" (e.g., start of standup), average 6 messages/minute/active user during that burst.

- Peak: 10 active users × 6 msg/min = 60 msg/min ≈ **1 msg/sec sustained**, bursting to ~5 msg/sec for short windows (thread replies, reactions counted separately).
- Reactions/typing-indicators: higher-frequency but tiny payloads (~20 bytes), estimate 3x message rate ≈ 15 events/sec peak.
- **Conclusion: trivially small** — a single Postgres instance handles 4–5 orders of magnitude more write throughput than this. Not a capacity concern at this scale; included for completeness and to establish the growth formula for Section 10 (linear in user count, ~0.1 msg/sec/user peak).

### 2.3 WebSocket connections & position-update rate

- **Connections:** 1 persistent WS per active client (multiplexed for presence/position/chat-delivery) → 50 concurrent WS connections. Trivial for a single event-loop server (Node/Go handle 10K+ idle WS on modest hardware).
- **Position updates, client→server:** 20 Hz per moving client. Worst case all 50 users moving simultaneously: 50 × 20 = **1,000 msg/sec inbound**, ~80 bytes/msg (x,y,heading,seq,ts) ≈ 80 KB/s ≈ 0.64 Mbps.
- **Server→client fan-out:** each update relayed only to spatially-nearby clients. Using the same nearest-8 neighbor cap as media: 1,000 × 8 = **8,000 msg/sec outbound** worst case, ≈ 640 KB/s ≈ 5.1 Mbps. In practice the server **downsamples broadcast to 10 Hz** (client-side dead-reckoning/interpolation smooths the gap) which halves this to ~4,000 msg/sec / 2.6 Mbps — a standard MMO-networking technique that trades a few ms of visual lag for a 2x reduction in fan-out, applied here because 20Hz visual smoothness doesn't require 20Hz network delivery.
- **Conclusion:** negligible bandwidth; the relevant cost is CPU cycles for spatial-grid lookups per tick, addressed in Section 6.1.

### 2.4 Postgres read/write QPS

Dominated by chat history reads, presence lookups, and room-state reads, not writes.

| Operation | Est. rate | Notes |
|---|---|---|
| Chat message writes | ~1–5/sec peak | From §2.2 |
| Chat history reads (scrollback, search) | ~20–40/sec peak | Cached aggressively in Redis for active channels; DB hit mostly on cache miss / search |
| Presence state reads | ~50/sec peak | One per client per few seconds; mostly served from Redis, not Postgres |
| Presence state writes | ~10/sec peak | Debounced; not every idle tick hits DB |
| Booking/calendar reads | <5/sec | Low frequency, cacheable |
| Audit log writes | ~5–10/sec | Async, batched |
| **Total effective Postgres QPS** | **~50–100/sec peak**, of which writes are <20/sec | Well within a single Postgres instance's comfortable range (thousands of QPS on NVMe for this row size) |

**Conclusion:** Postgres is not the bottleneck at this scale; it becomes relevant only past several hundred concurrent users (Section 10).

### 2.5 Object storage growth (90 days)

**Recordings:** assume, per §1.3, recording is opt-in. Estimate 30% of 50 users' meeting-hours get recorded, average meeting 45 min, 1 recorded meeting/user/day on days they meet (assume 60% of workdays have a recorded meeting per active user, ~5 meetings/day org-wide recorded).

- Recording bitrate (composited 720p, H.264, server-side egress): ~1.2 Mbps = 150 KB/s
- Per recording: 45 min × 60s × 150 KB/s ≈ 405 MB
- 5 recordings/day × 405 MB ≈ **2 GB/day**
- 90 days ≈ **180 GB**

**Chat/file attachments:** assume 50 users × 5 MB/day average (docs, images, screenshots) = 250 MB/day → 90 days ≈ **22.5 GB**

**Whiteboard/doc CRDT snapshots:** small (KB–low MB per doc), compacted (Section 6.2); estimate **<5 GB over 90 days** even with generous snapshot cadence.

**Total 90-day object storage: ≈ 210 GB**, call it **300 GB with 90-day-avg overhead/thumbnails/derivatives buffer.** A single NVMe-backed VPS with 1–2 TB local disk (or attached block storage) comfortably absorbs this for multiple retention cycles; MinIO with lifecycle rules auto-expires per §1.3 policy.

### 2.6 Total resource budget vs. 16 vCPU / 64 GB reference box

| Component | vCPU (steady) | vCPU (burst) | RAM | Notes |
|---|---|---|---|---|
| Media SFU (LiveKit/mediasoup) | 2 | 5 | 6 GB | CPU scales with concurrent forwarded streams, not bitrate directly (packet/crypto overhead per stream) |
| App/API services | 2 | 4 | 6 GB | Stateless HTTP/WS handlers |
| Spatial/presence service | 1 | 2 | 2 GB | In-memory spatial grid, position relay |
| Chat/collab service | 1 | 2 | 3 GB | Includes CRDT doc server |
| Recording/egress workers | 1 | 4 | 4 GB | ffmpeg processes, bursty by nature |
| Postgres | 2 | 3 | 16 GB | Shared buffers sized generously; this is the biggest fixed RAM allocation deliberately, since RAM is cheap insurance against query-plan regressions |
| Redis | 1 | 1 | 4 GB | Cache + pub/sub + presence ephemeral state |
| NATS (embedded/JetStream) | 1 | 1 | 2 GB | |
| MinIO | 1 | 2 | 4 GB | Plus disk I/O, not CPU-bound normally |
| Observability (Prometheus/Loki/Grafana/Alertmanager) | 1 | 2 | 6 GB | |
| k3s control plane + system overhead | 1 | 1 | 3 GB | |
| CI runner (self-hosted, transient) | 1 | 2 | 4 GB | Only during deploys |
| Headroom reserve | 2 | — | 4 GB | Explicit slack for OS cache, GC pauses, traffic spikes |
| **Total** | **16** | **~29 (burst, not simultaneous)** | **~64 GB** | |

**Interpretation:** steady-state utilization is comfortably under the 16 vCPU budget (~14 of 16 cores, ~87%, but with the reserve counted that's really ~12/16 = 75% pre-reserve). Burst totals exceed 16 vCPU on paper because bursts don't co-occur at full amplitude — the container orchestrator (k3s) uses CPU *requests* near the steady-state numbers and *limits* near burst numbers, letting the kernel scheduler timeshare bursts (recording spike + deploy CI rarely coincide with a media fan-out spike). RAM is the tighter constraint: 64 GB steady-state sum is ~60 GB, leaving ~4 GB slack — **this is what breaks first** if the org grows toward the top of the 10–50 range with heavy recording + large Postgres working set simultaneously. First scale action is therefore a RAM-focused vertical bump (Section 10), not a re-architecture.

**What breaks first as load grows within the single-node tier:** (1) SFU CPU, because packet-forwarding cost is roughly linear in (publishers × average-subscribers), i.e., it inherits the same fan-out multiplier from §2.1 — this is why the nearest-N cap exists; (2) Postgres RAM/cache-hit-ratio if chat history/search working set exceeds shared_buffers; (3) NVMe I/O during simultaneous recording writes + Postgres WAL flush, mitigated by putting recordings and DB WAL on separate volumes/mount points if disk becomes contended.

---

## 3. High-Level Architecture

### 3.1 Layer overview

```
[Browser Client] 
   ↓ HTTPS/WSS/WebRTC(DTLS-SRTP)
[Edge/Perimeter: Caddy/Traefik + Coturn(TURN/STUN)]
   ↓
[Ingress: k3s Ingress Controller + cert-manager]
   ↓
[Application Services (stateless, horizontally replicable)]
  - Auth/OIDC service
  - Spatial/Presence service
  - Chat/Collab service (CRDT doc server)
  - Room/Booking service
  - Calendar-sync service
  - Notification service
  - Admin/Analytics service
   ↓↑ (pub/sub, request/reply)
[Event Bus: NATS + JetStream]
   ↓↑
[Real-time Media Layer: LiveKit (SFU) + Coturn]
   ↓↑
[Data Layer: Postgres (primary) | Redis (cache/ephemeral) | MinIO (object storage)]
   ↓↑
[Orchestration/Observability: k3s | Prometheus | Loki | Grafana | Alertmanager]
   ↓
[CI/CD: Git → GitHub Actions/Drone → image build → Argo CD/Flux GitOps → k3s rolling deploy]
```

### 3.2 Client layer

Single-page app (React/Vue + Canvas/WebGL for the 2D map via a lightweight engine, e.g., PixiJS). Responsibilities: render avatars/map, run client-side prediction + interpolation for movement (masks the 10Hz relay from §2.3), manage local WebRTC peer connections via the SFU SDK, host the CRDT client (Yjs) with IndexedDB persistence for offline-tolerant doc editing.

**Alternative considered:** native desktop app (Electron) as primary client. Rejected as primary because the brief specifies "browser-based"; kept as a future optional wrapper for OS-level idle detection and system notifications, not a dependency of the core design.

### 3.3 Edge/perimeter

**Choice:** Caddy (or Traefik) as reverse proxy/TLS terminator + Coturn as TURN/STUN relay for WebRTC NAT traversal.

**Alternative:** Nginx. Rejected — Caddy gives automatic TLS cert issuance/renewal (ACME) out of the box, reducing operational surface for a self-hosted single-VPS deployment where there's no dedicated platform team to babysit cert rotation. Nginx remains a valid substitute if the team already standardizes on it; the design doesn't depend on Caddy specifically, only on "TLS-terminating reverse proxy."

Coturn is non-negotiable in a self-hosted design: without a TURN relay, any client behind symmetric NAT/restrictive firewall cannot establish a direct SRTP path to the SFU, and there is no managed TURN SaaS being used here (per N4).

### 3.4 Ingress & orchestration

**Choice:** k3s (lightweight Kubernetes) as the single-node orchestrator, with a documented path to standard multi-node k3s/k8s.

**Alternatives considered:**

| Option | Verdict |
|---|---|
| Plain Docker Compose | Simplest, but zero-downtime rolling deploys and multi-node scale-out require re-platforming later — violates N1's "no rewrite" constraint. Rejected. |
| Nomad | Good middle ground, lighter than k8s, but smaller ecosystem for Helm-packaged self-hosted OSS (LiveKit, MinIO, Postgres operators ship as Helm charts first). Rejected in favor of ecosystem leverage. |
| k3s | Single binary, <1 vCPU control-plane overhead on a solo node, identical API surface to full k8s, so "scale to multi-node" is a `k3s` agent-join operation and a StatefulSet replica-count change, not an architecture change. **Chosen.** |

k3s on one node looks like operational overkill for 10–50 users, but it is the mechanism that satisfies N1 (scale without rewrite) and N6 (zero-downtime rolling deploys via `Deployment` rolling-update strategy + readiness probes) without introducing a second orchestration paradigm later.

### 3.5 Application services

Deliberately a small number of coarse-grained services (not a large microservice mesh) — appropriate for a 10–50 user single-node deployment, while each service is independently scalable later because they're already stateless and communicate only via the event bus / shared data layer, never via in-process shared memory or sticky local state.

- **Auth service**: OIDC provider integration (Keycloak self-hosted, or Authentik) + session/token issuance.
- **Spatial/Presence service**: owns the in-memory spatial grid (Section 6.1), position relay, presence state machine.
- **Chat/Collab service**: chat persistence + CRDT document server (hosts Yjs documents, handles awareness protocol).
- **Room/Booking service**: meeting room lifecycle, calendar-aware desk/room booking.
- **Calendar-sync service**: polls/webhooks Google Calendar & Microsoft Graph, reconciles two-way.
- **Notification service**: fans out events to in-app WS, email (via self-hosted Postal/Mailu or SMTP relay), Web Push (VAPID).
- **Admin/Analytics service**: RBAC-gated queries over Postgres + a small OLAP-friendly aggregation table for usage analytics.

### 3.6 Real-time media layer

**Choice: SFU (Selective Forwarding Unit)** — specifically LiveKit (Go, Pion-based, open-source, self-hostable, built-in TURN/simulcast/recording egress).

**Alternatives considered:**

| Model | Bandwidth (client) | Server CPU | Latency | Verdict |
|---|---|---|---|---|
| Full mesh (P2P) | O(n) per client — infeasible beyond ~4 peers | ~0 (no server) | Lowest (direct) | Rejected: proximity groups can exceed 4 peers; mesh upload bandwidth explodes exactly where the product needs it most (crowded office). |
| MCU (transcode + composite) | O(1) — single downlink stream | Very high (transcodes every stream) | +150–300ms (decode/encode/composite) | Rejected: violates N2's <150ms budget outright; also the highest server cost by far. |
| **SFU (chosen)** | O(k) where k = subscribed peers (capped, §2.1) | Moderate (packet forwarding + simulcast layer selection, not full transcode) | Lowest achievable with a server in the path (~20–40ms added) | **Chosen**: only model consistent with the latency budget at meaningful group sizes, and it's the standard architecture (also used by Meet/Zoom/Teams internally) so it's well-understood operationally. |

**LiveKit vs. mediasoup vs. Janus:** mediasoup is a lower-level SDK (build-your-own-signaling); Janus is plugin-architecture but signaling is more manual; LiveKit ships a complete room/track/recording model with a client SDK and built-in egress-to-file/S3, which directly satisfies F3/F4 (rooms + recording) with less bespoke code. Mediasoup remains the fallback if LiveKit's opinionated room model ever becomes limiting, since both sit on the same SRTP/DTLS foundations and the client-facing WebRTC contract barely changes.

**One SFU serves both use cases** (proximity A/V and formal meeting rooms) as two different "room" configurations — proximity rooms are ephemeral, membership driven by spatial adjacency; meeting rooms are persistent/bookable. This avoids running two separate media stacks.

### 3.7 Event bus

**Choice: NATS with JetStream** (persistent streams where needed, e.g., recording-ready, calendar-sync events; plain pub/sub for ephemeral high-frequency events like position updates and presence pings).

**Alternatives considered:**

| Option | Verdict |
|---|---|
| Kafka | Excellent for high-throughput durable log use cases, but operationally heavy (ZooKeeper/KRaft, JVM, multi-broker tuning) for a single-VPS 10–50 user deployment — resource cost isn't justified until event volume is orders of magnitude higher. Rejected for this tier; revisit at Tier 3+ if event volume genuinely demands log-compaction/replay at scale. |
| RabbitMQ | Solid, but weaker native fit for ephemeral pub/sub broadcast patterns (presence/position) compared to NATS core; JetStream gives comparable durability guarantees to Rabbit's persistent queues when needed, in a single lightweight binary. |
| **NATS + JetStream** | Single small Go binary (<50MB RAM baseline), sub-ms local pub/sub latency (fits the <200ms p95 propagation budget with huge margin), JetStream adds at-least-once durable delivery only for the events that need it (recording-ready, calendar-sync, audit trail), and NATS clusters natively for the multi-node tier without a protocol change. **Chosen.** |

### 3.8 Data layer

- **Postgres**: system of record for orgs, users, RBAC, rooms, bookings, chat metadata/messages, calendar links, audit log, recording metadata. Chosen over a multi-model DB (e.g., FaunaDB, ArangoDB) because: relational integrity matters for RBAC/org-isolation (foreign keys + row-level security are a natural fit, Section 5.2), the team gets one well-understood operational model (backup/replication/tuning), and Postgres extensions (`pg_trgm`/full-text search, `pgvector` if future semantic search is wanted) cover most "multi-model" asks without adding a second database technology. A dedicated document DB was considered for CRDT snapshots specifically; rejected in favor of storing CRDT binary snapshots as `bytea`/object-storage blobs referenced from Postgres rows — keeps a single source of truth for "what exists" while large blobs live where they're cheap (MinIO).
- **Redis**: ephemeral/cache tier — session tokens, presence state (short TTL keys), rate-limiting counters, chat channel read-cursors, hot message cache, pub/sub fan-out assist for WS servers. Nothing here is a system of record; total data loss on Redis restart degrades UX (presence resets, caches cold) but loses no durable data.
- **MinIO**: S3-compatible object storage — recordings, chat attachments, whiteboard/doc CRDT snapshot blobs, exported GDPR data bundles. Chosen over local filesystem storage because it gives an S3 API from day one, meaning "add more storage nodes later" or "point at real S3/Backblaze/Wasabi" is a config change, not a rewrite — directly satisfies N1 and N4 (self-hostable now, swappable later).

### 3.9 Orchestration/observability

Prometheus (metrics) + Loki (logs) + Grafana (dashboards) + Alertmanager (alert routing to email/Slack/PagerDuty-compatible webhook) — the de facto open-source observability stack, chosen for tight Grafana-ecosystem integration and because all four are lightweight enough to co-reside on the reference VPS (~6GB RAM budget in §2.6).

### 3.10 CI/CD

Git push → GitHub Actions (or self-hosted Drone/Gitea Actions if avoiding GitHub as an external dependency matters to the org) → build container images → push to a self-hosted registry (or GHCR) → Argo CD (GitOps) detects new image tag → k3s rolling update with readiness/liveness probes → automatic rollback on failed health check. Target <10 minutes commit-to-prod is achievable because: build is incremental (layer-cached), test suite runs in parallel, and the rollout itself is a k8s rolling update (seconds to a couple minutes for a handful of replicas), not a full-stack redeploy.

### 3.11 Architecture diagram (described for redrawing)

**Groupings (boxes):**
1. **Client** (browser): Map/Avatar renderer, WebRTC client, Chat/CRDT client, Service worker (push).
2. **Edge**: Caddy (TLS/reverse proxy), Coturn (TURN/STUN).
3. **k3s cluster (single node today, multi-node later)**, containing:
   - **App tier pods**: Auth, Spatial/Presence, Chat/Collab, Room/Booking, Calendar-sync, Notification, Admin/Analytics.
   - **Media tier pods**: LiveKit SFU (+ egress workers).
   - **Event bus pod**: NATS+JetStream.
   - **Data tier pods/statefulsets**: Postgres, Redis, MinIO.
   - **Observability pods**: Prometheus, Loki, Grafana, Alertmanager.
4. **External integrations** (outside the cluster, internet-reachable): Google Calendar API, Microsoft Graph API, SMTP relay / self-hosted mail (Postal).
5. **CI/CD** (can be external runner or in-cluster): Git repo → build → registry → Argo CD → cluster.

**Arrows (every one labeled with protocol + purpose):**
- Client → Caddy: HTTPS (REST/GraphQL calls), WSS (WebSocket signaling/chat/presence/position).
- Client ⇄ Coturn: STUN (NAT discovery), TURN (relayed media fallback) — UDP/TCP 3478/5349.
- Client ⇄ LiveKit SFU: WebRTC (DTLS-SRTP over UDP, ICE-negotiated) — audio/video/screen-share media; WSS for LiveKit signaling.
- Caddy → App tier pods: HTTP (reverse-proxied REST/GraphQL), WS passthrough (signaling upgraded connections).
- App tier pods ⇄ NATS: NATS protocol (pub/sub + JetStream persisted subjects) — presence.updated, chat.message.created, room.started, recording.ready, calendar.sync.completed, etc.
- Spatial/Presence pod ⇄ Redis: RESP protocol — ephemeral presence keys, pub/sub assist for multi-instance WS fan-out.
- Chat/Collab pod ⇄ Postgres: SQL (libpq) — message persistence, search queries.
- Chat/Collab pod ⇄ MinIO: S3 API (HTTPS) — attachment upload/download, CRDT snapshot blobs.
- Room/Booking pod ⇄ Postgres: SQL — room/booking CRUD.
- Calendar-sync pod ⇄ Google Calendar API / Microsoft Graph API: HTTPS REST + OAuth2 — two-way event sync, webhook receivers for push notifications from Google/Microsoft.
- Notification pod ⇄ SMTP relay: SMTP — transactional email.
- Notification pod → Client: Web Push protocol (VAPID) via browser push service — background notifications.
- LiveKit SFU → Egress worker: internal RPC/gRPC — triggers recording start/stop.
- Egress worker → MinIO: S3 API — recording file upload (chunked, resumable).
- Egress worker → NATS: publishes `recording.ready` / `recording.failed` events.
- Auth pod ⇄ Postgres: SQL — user/org/RBAC lookups.
- Auth pod ⇄ OIDC provider (Keycloak/Authentik, in-cluster): OIDC/OAuth2 — login, MFA, token issuance.
- All app-tier pods → Prometheus: HTTP `/metrics` scrape (pull).
- All pods → Loki: log shipping (push, via Promtail/Vector sidecar or DaemonSet).
- Prometheus → Alertmanager: alert rule firing (HTTP).
- Alertmanager → on-call: webhook/email/Slack-compatible notification.
- Grafana ⇄ Prometheus/Loki: HTTP query API — dashboards.
- CI runner → container registry: HTTPS (image push).
- Argo CD ⇄ k3s API server: Kubernetes API (HTTPS) — reconciles desired state, triggers rolling update.
- Argo CD ⇄ Git repo: HTTPS/SSH — polls/webhook for manifest changes (GitOps pull model).

---

## 4. API Design

### 4.1 Resource model (REST, primary interface)

Base path `/api/v1`, all resources scoped implicitly to the caller's org via the auth token (Section 5, 9.2) — no org ID appears in the URL, preventing accidental cross-org enumeration.

```
/auth/{login, callback, refresh, logout, mfa/verify}
/users/{id}
/orgs/{current}                      (single-org-per-token; admin-only mutate)
/rooms                               (meeting rooms — CRUD + /rooms/{id}/join, /start, /end)
/rooms/{id}/recordings
/bookings                            (rooms + desks, unified resource type field)
/channels, /channels/{id}/messages, /channels/{id}/threads/{id}
/dms/{userId}/messages
/search/messages?q=
/documents, /documents/{id}/snapshot
/whiteboards, /whiteboards/{id}/snapshot
/calendar/events, /calendar/accounts (OAuth-linked calendar connections)
/presence/me
/notifications
/admin/users, /admin/roles, /admin/analytics/usage, /admin/audit-log
```

### 4.2 Representative endpoints

**Auth**
```
POST /api/v1/auth/login
  → 302 redirect to OIDC provider (Authorization Code + PKCE)
GET  /api/v1/auth/callback?code=...&state=...
  → exchanges code, sets httpOnly refresh-token cookie, returns short-lived access token
POST /api/v1/auth/refresh
  → rotates access token using refresh cookie; refresh token itself rotated (reuse detection)
POST /api/v1/auth/mfa/verify   { "code": "123456" }
  → required step if org policy mandates MFA and it wasn't satisfied upstream by the IdP
```

**Rooms**
```
POST /api/v1/rooms
  { "name": "Design Review", "type": "instant"|"scheduled", "startsAt"?, "maxParticipants": 12 }
  → 201 { "id", "joinUrl", "livekitToken" }

POST /api/v1/rooms/{id}/join
  → 200 { "livekitToken", "wsUrl", "iceServers": [...] }

GET  /api/v1/rooms/{id}/recordings
  → 200 [ { "id", "status": "processing"|"ready"|"failed", "durationSec", "downloadUrl", "expiresAt" } ]
```

**Chat**
```
POST /api/v1/channels/{id}/messages
  { "body": "...", "attachments": ["file_id"], "threadId"? }
  → 201 { "id", "createdAt", "authorId" }   (also emitted over WS + event bus, see 4.3/4.4)

GET  /api/v1/search/messages?q=deploy+friday&channel={id}&after=2026-04-01
  → 200 { "results": [...], "nextCursor" }
```

**Calendar**
```
POST /api/v1/calendar/accounts     { "provider": "google"|"microsoft", "oauthCode": "..." }
  → links external calendar; triggers initial sync job

GET  /api/v1/calendar/events?from=&to=
  → merged view of internal bookings + external calendar busy blocks
```

**Admin**
```
GET  /api/v1/admin/analytics/usage?range=30d
  → { "dau": [...], "avgSessionMin": ..., "meetingsHosted": ..., "recordingStorageGB": ... }

POST /api/v1/admin/users/{id}/role   { "role": "member"|"room_admin"|"org_admin" }
```

### 4.3 WebSocket message contracts

Single multiplexed WS connection per client (`wss://.../ws`), envelope pattern with a `type` discriminator:

```jsonc
// Client → Server: position update (20Hz, only while moving)
{ "type": "position.update", "x": 412.5, "y": 88.0, "heading": 1.57, "seq": 10233, "ts": 1782... }

// Server → Client: nearby peer position (relayed, downsampled to 10Hz per §2.3)
{ "type": "peer.position", "userId": "u_123", "x": 415.0, "y": 90.2, "heading": 1.6, "seq": 10234, "ts": ... }

// Server → Client: proximity session change (drives WebRTC connect/disconnect)
{ "type": "proximity.enter", "userId": "u_456", "distance": 3.2, "livekitToken": "..." }
{ "type": "proximity.leave", "userId": "u_456" }

// Server → Client: presence update
{ "type": "presence.updated", "userId": "u_789", "status": "in-meeting", "source": "calendar", "since": "..." }

// Client → Server: chat send (also available via REST; WS path used for lowest-latency delivery)
{ "type": "chat.send", "channelId": "c_1", "body": "...", "clientMsgId": "uuid-for-dedup" }

// Server → Client: chat delivery
{ "type": "chat.message", "id": "m_1", "channelId": "c_1", "authorId": "u_1", "body": "...", "createdAt": "..." }

// Server → Client: typing indicator
{ "type": "chat.typing", "channelId": "c_1", "userId": "u_1", "expiresAt": "..." }
```

Delivery guarantees: `position.update`/`peer.position` are fire-and-forget (UDP-like semantics over WS — a dropped frame self-heals on the next tick); `chat.send`/`chat.message` carry a client-generated idempotency key and are acked, with REST fallback if the WS is down (client queues and retries via REST, server dedups on `clientMsgId`).

### 4.4 Event bus subjects & payloads (NATS)

Naming convention: `{domain}.{entity}.{action}` — hierarchical for wildcard subscription (e.g., `chat.>` for all chat events). JetStream-persisted subjects marked **[JS]**; ephemeral core-NATS marked **[core]**.

| Subject | Persistence | Payload (JSON) | Purpose |
|---|---|---|---|
| `presence.updated` | core | `{userId, orgId, status, source, ts}` | Fan out presence changes to all app instances holding WS connections for that org |
| `chat.message.created` | **[JS]** | `{msgId, channelId, orgId, authorId, bodyHash, ts}` | Durable — feeds search indexer, notification service, audit log |
| `room.started` | **[JS]** | `{roomId, orgId, hostId, type, ts}` | Triggers notification fan-out, analytics counter |
| `room.ended` | **[JS]** | `{roomId, orgId, durationSec, participantCount, ts}` | Analytics, triggers recording finalization check |
| `recording.ready` | **[JS]** | `{recordingId, roomId, orgId, storageKey, durationSec, sizeBytes, ts}` | Notifies room participants, updates DB row, starts retention-timer |
| `recording.failed` | **[JS]** | `{recordingId, roomId, orgId, reason, ts}` | Alerting + retry/cleanup workflow (Section 6.4) |
| `calendar.sync.completed` | **[JS]** | `{accountId, orgId, userId, eventsAdded, eventsRemoved, ts}` | Drives presence auto-update from calendar, admin visibility |
| `spatial.zone.crowded` | core | `{mapId, zoneId, orgId, occupantCount, ts}` | Internal signal to spatial service to enforce nearest-N cap / suggest room breakout |

All persisted subjects use JetStream with at-least-once delivery + consumer-side idempotency (dedup on the entity's natural key), since NATS JetStream guarantees at-least-once, not exactly-once, delivery.

---

## 5. Data Model

### 5.1 Core entities & relationships

```
Org (1) ──< User (N)                       users belong to exactly one org (single-tenant-per-token model)
Org (1) ──< Role (N) ──< UserRole (N) >── User   (RBAC join table)
Org (1) ──< Map (N) ──< MapZone (N)        spatial layout definition
User (1) ──< AvatarState (1)               ephemeral position, mirrored to Redis, snapshotted to Postgres periodically
Org (1) ──< Room (N)                       meeting rooms (type: instant|scheduled|persistent)
Room (1) ──< Booking (N)                   scheduling entries (rooms AND desks share this table, resourceType column)
Room (1) ──< Recording (N)
Org (1) ──< Channel (N) ──< Message (N) ──< Thread (0..1 self-referential) 
Message (1) ──< Reaction (N)
Message (1) ──< Attachment (N) ──(FK)── ObjectStorageRef
User (1) ──< DirectMessageThread (N) >── User   (M:N via join)
Org (1) ──< Document (N) ──< DocSnapshot (N)     (CRDT snapshots, see 6.2)
Org (1) ──< Whiteboard (N) ──< WhiteboardSnapshot (N)
User (1) ──< CalendarAccount (N)            OAuth-linked external calendar
CalendarAccount (1) ──< CalendarEvent (N)   synced external events (cache of source of truth)
Org (1) ──< AuditLogEntry (N)
Org (1) ──< NotificationPreference (N) >── User
```

### 5.2 Multi-tenancy (org isolation) as a first-class constraint

- **Every** tenant-scoped table carries a non-nullable `org_id` column, including join/child tables that could technically derive it transitively (denormalized deliberately for isolation enforcement, not just convenience).
- **Postgres Row-Level Security (RLS)** policies enforce `org_id = current_setting('app.current_org_id')` on every tenant table; the application sets this session variable once per connection-checkout from the request's verified auth context. This means a bug in application-layer WHERE-clause logic **cannot** leak cross-org data — the database itself is the last line of defense, not just the app.
- Object storage keys are prefixed `orgs/{orgId}/...` in MinIO, and bucket policies scope service-account credentials per-org-prefix for the highest-sensitivity data (recordings) where feasible, so even storage-layer credential leakage doesn't grant an org's data to another.
- NATS subjects include `orgId` in the payload (not the subject name, to keep wildcard subscriptions simple for a single-org-per-node deployment), but at Tier 3+ (multi-org SaaS on shared infra) the subject naming convention extends to `{domain}.{orgId}.{entity}.{action}` with per-org subject-permission ACLs in NATS — called out now so the event contract doesn't need to change shape later, only gain a path segment.
- Redis keys are namespaced `org:{orgId}:...`.

### 5.3 What lives where, and why

| Store | Data | Rationale |
|---|---|---|
| **Postgres** | Users, orgs, roles, rooms, bookings, channels, messages (text + metadata), reactions, calendar event cache, document/whiteboard *metadata* (not full CRDT payload), recording metadata, audit log | System-of-record data needing ACID guarantees, relational integrity (FKs for RBAC/org isolation), and RLS enforcement. |
| **Redis** | Session/token cache, presence ephemeral state (TTL-based), avatar live position (last-known, for reconnect recovery), rate-limit counters, typing indicators, WS-instance routing table (which app pod holds which user's socket, for multi-instance fan-out) | Data that is either short-lived by nature or purely a performance cache reconstructible from Postgres/client state — losing it degrades UX but never loses durable business data. |
| **MinIO (object storage)** | Recording video files, chat attachments, CRDT document/whiteboard binary snapshots, GDPR export bundles | Large binary blobs poorly suited to relational row storage; S3-API access pattern (presigned URLs) offloads bandwidth from app servers directly to storage. |
| **NATS JetStream** | Transient durable event log (bounded retention, e.g., 7 days) for the events in §4.4 | Not a system of record — it's a delivery/replay mechanism for decoupling producers/consumers; Postgres remains the durable state, JetStream just guarantees consumers eventually see the event even if briefly offline. |

---

## 6. Deep Dives: The Four Hardest Sub-Problems

### 6.1 Spatial proximity → WebRTC subscription management at scale

**Problem statement:** Naively, every avatar movement requires checking distance to every other avatar (O(n²) per tick), and naively connecting proximity media means every avatar in a crowded zone opens a WebRTC track to every other avatar in range (O(k) tracks per user, and if k isn't bounded, a crowded "town hall" of 50 people collapsing into one radius creates 50×49 potential media links).

**Options considered:**
1. **Brute-force O(n²) distance check + uncapped mesh-per-zone** — rejected outright; doesn't survive past ~15-20 co-located users (both CPU for distance checks and SFU fan-out blow up together).
2. **Spatial partitioning (uniform grid or quadtree) + uncapped subscription within radius** — solves the O(n²) discovery problem but not the O(k) fan-out problem; a genuinely crowded single cell still creates unbounded subscriptions.
3. **Spatial partitioning + nearest-N subscription cap (chosen)** — solves both.

**Chosen approach:**
- The map is divided into a **uniform coarse grid** (cell size = proximity radius, e.g., 2x the audio-connect radius). Each avatar's position update is hashed to a cell ID; the spatial service maintains an in-memory map of `cellId → Set<userId>`. On each position update, the service only needs to check the avatar's own cell plus its 8 neighboring cells (constant-time, not O(n)) for candidates within actual radius — this collapses discovery to **O(occupants-of-9-cells)** instead of O(n).
- Among candidates within true proximity radius, the service ranks by distance and keeps only the **nearest 8** (the §1.3 cap) as "should have live media." Entering the nearest-8 set emits `proximity.enter` (client establishes a LiveKit subscription to that peer's track); falling out emits `proximity.leave` (subscription torn down). This is **hysteresis-banded** (enter threshold slightly inside the radius, leave threshold slightly outside) to prevent rapid connect/disconnect flapping when an avatar sits exactly at the boundary.
- Audio volume falloff is computed **client-side** per connected peer (`gain = f(distance)`, e.g., inverse-square or linear ramp to zero at radius edge) using the position data already being relayed — no extra server round-trip needed, and it updates every position tick rather than only on enter/leave.
- Because the cap is a constant (8), per-user media cost is bounded **regardless of total zone occupancy** — a 200-person crowded floor costs each individual user the same 8-peer fan-out as a 10-person floor; the *aggregate* SFU cost still grows with total occupancy, but linearly (not quadratically), and that's exactly the number budgeted in §2.1/§2.6.
- When a cell's occupancy exceeds a threshold (`spatial.zone.crowded` event, §4.4), the client UI nudges users toward "break out to a room" — a product-level release valve, not just an engineering one.

**Failure modes:**
- **Grid cell boundary thrashing**: an avatar moving along a cell boundary could rapidly change candidate sets. Mitigated by the hysteresis band and by always including the avatar's actual 9-cell neighborhood (not just its own cell) so cell-crossing doesn't itself cause a discontinuity in *candidates*, only in the ranked nearest-8 subset, which is already smoothed.
- **Spatial service becomes a single point of failure for an entire map's proximity logic**: mitigated by keeping it stateless-restartable (grid state rebuilt from the latest position snapshot in Redis within one tick after restart) and, at multi-node scale, sharding by map/zone so no single instance owns the whole org's spatial state (Section 10).
- **SFU subscription storms on mass re-entry** (e.g., server restart, everyone reconnects at once): mitigated by jittered reconnect backoff on the client and by the nearest-8 cap naturally throttling how many *new* subscriptions any single client requests even during a storm.

### 6.2 Real-time collaborative editing (CRDT)

**Problem statement:** Multiple users editing the same whiteboard/doc concurrently need convergent merge without a central lock, tolerate offline edits, and must not let history grow unbounded (every keystroke as a permanent op would make documents balloon indefinitely).

**Options considered:**
- **Operational Transform (OT)** — proven (Google Docs lineage), but requires a central server to totally-order and transform operations, and is notoriously hard to implement correctly for non-text/rich structures (whiteboard shapes, nested structures) without significant custom transform-function engineering.
- **CRDT (chosen, specifically Yjs-style)** — merges commute and associate without a central arbiter; the same engine handles both rich-text (docs) and structured scene-graph (whiteboard shapes/strokes) via CRDT-backed shared types (Y.Map/Y.Array/Y.XmlFragment), satisfying both F6 sub-requirements with one library rather than two conflict-resolution systems.

**Chosen approach:**
- Each document/whiteboard is a **Yjs document**; clients connect to the Chat/Collab service's doc-server over WebSocket, exchanging CRDT update messages (binary diffs) via the standard Yjs sync protocol (state-vector exchange → delta updates).
- The **awareness protocol** (ephemeral, not part of the CRDT log) carries cursor positions/selection/who's-online-in-this-doc — explicitly *not* persisted, avoiding unbounded growth from cursor-movement noise.
- **Persistence**: incremental updates are appended to a compact update log in Postgres (`bytea` rows) up to a threshold (e.g., 100 updates or 5 minutes), then **compacted into a single snapshot** (`Y.encodeStateAsUpdate`) stored in MinIO, with the Postgres row updated to point at the new snapshot and the superseded incremental updates deleted. This is the core mechanism preventing unbounded history growth — the log is a short-lived write buffer, not a permanent audit trail; document *history/versioning* (if desired as a product feature) is a deliberate, separate, user-triggered "save version" snapshot, not a side effect of every edit.
- Offline editing: client persists to IndexedDB locally (Yjs has first-class support for this), reconciling via the same state-vector diff exchange on reconnect — no special "offline mode," just a longer gap between syncs.

**Failure modes:**
- **Snapshot compaction racing with live edits**: mitigated by compacting from a consistent state-vector snapshot while continuing to buffer new incremental updates in a fresh log segment (double-buffer pattern), never blocking live edits during compaction.
- **Unbounded awareness-state leak** if a client disconnects uncleanly: mitigated by a server-side timeout that clears a client's awareness state after a short grace period (ties into presence-flapping handling, §6.3).
- **Large document performance cliff** (very large whiteboards): mitigated by encouraging spatial sharding of very large boards into linked sub-boards at the product level; not solved purely at the engineering layer, called out as a known scaling edge.

### 6.3 Presence consistency under flaky connections

**Problem statement:** Mobile/laptop-sleep/WiFi-drop scenarios cause WebSocket disconnects that don't reflect genuine "user left"; naively marking a user offline on every disconnect creates presence "flapping" (rapid online/offline toggling) that's worse UX than a slightly-stale presence indicator, and mass reconnects (e.g., after a server deploy) can create a reconnect storm.

**Options considered:**
- **Immediate offline-on-disconnect** — simplest, but produces visible flapping on any network hiccup (a 2-second WiFi drop shouldn't tell a colleague "they left").
- **Heartbeat + grace-period state machine (chosen)**.

**Chosen approach:**
- Presence is modeled as an explicit state machine: `online → grace-period(disconnected) → offline`, plus independent orthogonal states `away` (idle-detected) and `in-meeting`/`dnd` (explicit or calendar-driven), where `in-meeting`/`dnd` take precedence in display over the connection-based online/away signal.
- Each client sends a heartbeat (piggybacked on the position/presence WS channel) every ~15s. On WS disconnect, the server does **not** immediately publish `presence.updated: offline`; it starts a grace timer (~30–45s). If the client reconnects within the grace period (same session token), presence silently reverts to its pre-disconnect state with **no** externally-visible flap. Only if the grace period expires does the server publish the offline transition.
- Reconnection uses the session's last known sequence number so the client resumes position/chat delivery without a full state resync unless the gap exceeded a resync threshold — bounding the cost of brief drops.
- **Reconnect storms** (e.g., rolling deploy bounces all WS connections at once): the client reconnect logic uses **jittered exponential backoff** (base ~500ms, full jitter, cap ~10s), and the server's grace-period logic means a coordinated, near-simultaneous mass-reconnect within the grace window produces **zero** presence-state churn — the deploy is invisible to presence, which is precisely why the grace period is sized larger than a typical rolling-update pod-cycle time.
- Calendar-driven presence (`in-meeting` from a synced calendar event) is treated as a **higher-priority overlay** on top of the connection state machine, not a replacement — a user can be `online` (connected) and simultaneously flagged `in-meeting` (calendar says so), and the UI shows the more specific one.

**Failure modes:**
- **Grace period too long** masks genuine departures (colleague looks "online" for 45s after actually closing the laptop) — tuned as a product/UX trade-off, exposed as an org-configurable setting for teams that prioritize accuracy over flap-suppression.
- **Presence service restart** momentarily loses in-memory grace-timers: mitigated by grace-period state being written to Redis (with TTL = grace period) rather than purely in-process memory, so a service restart doesn't spuriously flip everyone offline.
- **Split-brain across multiple app-tier instances** (multi-node tier): a user's WS could reconnect to a *different* instance than the one holding their grace timer. Mitigated by presence grace-state living in shared Redis (not per-instance memory), so any instance can observe/clear it — this is exactly why grace-timer state was put in Redis instead of local memory even at single-node scale, to make the multi-node behavior identical without a later rewrite.

### 6.4 Recording pipeline reliability

**Problem statement:** Server-side egress (compositing a room's tracks to a file) can fail mid-recording (worker crash, disk-full, network blip to object storage), can produce partial/corrupt uploads, and downstream consumers (notification service, UI) need reliable delivery of "recording is ready," not a fire-and-forget webhook that might silently vanish.

**Options considered:**
- **Direct single-shot upload on recording stop** — simplest, but a crash mid-meeting loses the entire recording with no partial artifact. Rejected.
- **Chunked/segmented recording with incremental upload (chosen)**.

**Chosen approach:**
- LiveKit's egress worker records in **segments** (e.g., HLS-style fragments, a few seconds to a minute each) and uploads each segment to MinIO as it completes, rather than buffering the entire meeting in memory/disk until the end. A recording's Postgres row tracks `status: recording → finalizing → ready|failed` plus a list of confirmed-uploaded segment keys.
- **Egress failure mid-recording**: if the egress worker process dies, already-uploaded segments are **not lost** (they're durable in MinIO already); the orchestrator (k3s) restarts the egress pod, which on restart checks for an in-progress recording assigned to it (via a lease record in Postgres/Redis with a heartbeat) and either resumes segment upload (if the room is still active) or triggers **finalization from partial segments** (if the room ended during the outage) — the recording is marked `ready` with actual duration less than the full meeting, and `recording.failed` is *not* what's emitted (a partial recording is still useful) unless zero segments exist, in which case it genuinely is `failed`.
- **Partial uploads** (a segment upload that started but didn't complete, e.g., network blip to MinIO): uploads use S3 multipart upload semantics; an incomplete multipart upload is never referenced by the recording's segment manifest until MinIO confirms the multipart completion (`ETag` returned), so a partial segment simply doesn't appear in the manifest — the recording is finalized from whatever manifest entries are confirmed, and a background sweep job aborts stale incomplete multipart uploads (MinIO lifecycle rule) to reclaim storage.
- **Webhook/event delivery guarantee**: `recording.ready`/`recording.failed` are published to **NATS JetStream** (not a raw outbound HTTP webhook), which gives at-least-once durable delivery with consumer acknowledgment — the notification service and UI-facing WS layer are JetStream *consumers* with a durable consumer name, so if either is down when the event fires, it replays the event on reconnect rather than losing it. If an org configures an *external* webhook (e.g., to pipe recordings into a third-party archive), that's implemented as a dedicated outbound-webhook worker that itself consumes from JetStream (inheriting the same durability) and retries the external HTTP call with exponential backoff + dead-letter logging, rather than the core system depending on a bare fire-and-forget POST.
- **Retention enforcement**: a scheduled job (k8s CronJob) scans recordings past their org's retention window and issues a hard delete against MinIO plus a tombstone row in Postgres (not just a soft-delete flag), and this same job path is reused for GDPR delete requests (Section 9.3) so there is only one deletion code path to test and trust.

**Failure modes:**
- **Lease-holder ambiguity** if two egress pods both believe they own a recording after a network partition: mitigated by a Redis lease with a short TTL and fencing token (monotonic version) written alongside the lease, so a stale worker's late write is rejected by the segment-manifest writer if its fencing token is behind the current lease holder's.
- **MinIO unavailable during an active recording**: segments buffer briefly to local ephemeral disk (bounded queue, e.g., 2 minutes worth) and retry upload; if MinIO is down longer than the buffer can absorb, the recording finalizes with a gap and the room host is notified in-app that recording was interrupted — visible degradation rather than silent data loss.
- **Notification service downtime** at the moment `recording.ready` fires: covered by the JetStream durable-consumer replay described above — no special-casing needed.

---

## 7. Bottlenecks, Failure Modes & Mitigations (Single-VPS Tier)

| Single point of failure | Blast radius | Detection | Recovery / RTO / RPO |
|---|---|---|---|
| **The VPS itself** (host failure, kernel panic, provider outage) | Total outage — everything (media, chat, data) | External uptime probe (from a separate provider/region) + Alertmanager paging on scrape failure of all `/health` endpoints simultaneously | Automated: infra-as-code (Terraform) redeploys the stack on a replacement VPS from the last snapshot; **RTO ≈ 15–30 min** (provision + restore), **RPO ≈ time since last backup**, tightened by continuous WAL archiving for Postgres (Section 7, near-zero data-loss for DB) and MinIO's own replication-lag if using a remote mirror. |
| **Postgres (single instance, no replica at this tier)** | Auth, chat persistence, bookings, RBAC — effectively everything except in-flight media | `pg_isready` probe failure; replication-lag/connection-count alerts; query-latency p99 alert | Automated restart via k8s liveness probe first (covers process crash, RTO seconds); for data corruption/disk failure, restore from continuous WAL-archived backup (e.g., WAL-G/pgBackRest to MinIO or off-box storage) — **RTO ≈ 10–20 min, RPO ≈ <5 min** (WAL shipping interval). |
| **NVMe disk failure** | Postgres + MinIO + all local state | Disk SMART/latency alerts, filesystem-error log alerts (Loki) | Requires host-level RAID or the VPS provider's block-storage redundancy (recommended even at single-node tier as a cheap mitigation); otherwise full restore from off-box backup — **RTO ≈ 30–60 min, RPO = last off-box backup**, which is *why* backups must be off-box (not just another partition on the same disk). |
| **LiveKit SFU pod crash** | All active proximity audio/video and meeting rooms drop simultaneously; chat/presence/docs unaffected | LiveKit `/health`, WebRTC connection-failure spike in client-side telemetry, Prometheus `livekit_active_rooms` dropping to zero unexpectedly | k8s restarts pod automatically (RTO ~10-30s); clients auto-reconnect (jittered backoff, §6.3) and rejoin rooms/proximity zones from current position — **no data loss** (media isn't persisted except active recordings, which fail over per §6.4). |
| **NATS/JetStream down** | Presence updates, new-chat delivery-via-events, recording-ready notifications stall; direct REST paths for chat still work in degraded mode if the app falls back to direct-DB-write + poll | NATS server health metric, consumer-lag alert | k8s restart, RTO seconds; JetStream persists to disk so no event-log loss on restart, **RPO ≈ 0** for anything already ack'd to JetStream before the crash. |
| **Redis down** | Presence appears to reset (everyone shows a transient "reconnecting" state), caches cold (temporary latency increase on chat scrollback), rate-limiting fails open or closed depending on config | Redis `PING` health check, cache-hit-ratio alert dropping to zero | k8s restart, RTO seconds; **no durable data loss** by design (Section 5.3) — this is exactly why nothing durable lives only in Redis. |
| **MinIO down** | New file/recording uploads fail; existing chat/text functions unaffected; in-progress recordings buffer locally per §6.4 up to their buffer limit | MinIO health endpoint, S3-API error-rate alert | k8s restart RTO seconds (single-node MinIO); for actual disk loss, restore from off-box backup/replication target, RPO = last MinIO backup snapshot/replication lag. |
| **Ingress/Caddy** | Total inbound outage (nothing reachable) despite backend health | External synthetic HTTP probe | k8s restart, RTO seconds; TLS cert state is stored in a persistent volume (not regenerated from scratch) to avoid ACME rate-limit issues on rapid restart loops. |
| **k3s control plane** (single-node) | Cannot deploy/scale/heal pods, but *already-running* pods keep serving traffic (k8s data plane ≠ control plane) | k3s API server health metric | Control-plane restart doesn't interrupt running workloads; genuine node loss falls back to the "VPS itself" row above. |

**Availability math for 99.5% vs. 99.9%:** 99.5% ≈ 3.65 hours/month allowed downtime — achievable on a single VPS purely through fast automated restarts (seconds-to-minutes RTO on the transient failures above) plus a handful of planned-maintenance windows; the VPS-itself and disk-failure rows are the tail risk that a single node cannot fully eliminate. **99.9% (≈43 min/month)** requires removing "the VPS itself" as a single point of failure — i.e., the multi-node HA tier in Section 10 — because no amount of software resilience compensates for one physical host being the entire fault domain.

---

## 8. Security & Compliance Design

### 8.1 Defense-in-depth layers (public internet → data-at-rest)

1. **Network edge**: firewall (only 443/UDP-media-range/22-admin exposed), DDoS-basic rate-limiting at Caddy, fail2ban on SSH.
2. **TLS everywhere**: Caddy auto-TLS (ACME) for all HTTP/WS traffic; WebRTC media is DTLS-SRTP encrypted end-to-end regardless of transport (mandatory in the WebRTC spec, not optional).
3. **Authentication**: OIDC (self-hosted Keycloak/Authentik) as the identity provider — supports MFA (TOTP/WebAuthn) enforced at the IdP level per org policy, so MFA logic isn't duplicated/hand-rolled in the app.
4. **Authorization (RBAC)**: role → permission mapping enforced at the API-gateway/service layer *and* redundantly at the Postgres RLS layer (§5.2) — two independent enforcement points so a bug in one doesn't fully compromise isolation.
5. **Application layer**: input validation, output encoding (XSS), parameterized queries only (SQLi), CSRF tokens on state-changing REST calls from browser context, rate limiting per-user/per-IP (Redis-backed).
6. **Secrets management**: no plaintext secrets in images/manifests/git; k3s Secrets are Sealed Secrets (bitnami sealed-secrets) or backed by an external vault (HashiCorp Vault / OpenBao self-hosted) for production-grade rotation; database credentials, OIDC client secrets, calendar OAuth client secrets, TURN shared secrets, S3 keys all sourced this way. Secrets injected as env vars/mounted files at runtime, never baked into images.
7. **Data at rest**: Postgres and MinIO volumes encrypted at the disk/filesystem layer (LUKS or provider-managed disk encryption); backups encrypted independently (age/GPG-encrypted backup archives) before leaving the host, so a stolen backup file alone is not decryptable.
8. **Backups**: automated, off-box, encrypted, with periodic restore-drill verification (an untested backup is not a backup) — WAL-continuous for Postgres, versioned bucket replication for MinIO.
9. **Audit logging**: every RBAC-relevant action (login, role change, recording access, export/delete requests, admin config change) written to the append-only `AuditLogEntry` table, itself covered by RLS and excluded from normal user-facing delete paths.

### 8.2 AuthN/AuthZ flow

- **Login**: browser → Caddy → Auth service → redirect to OIDC provider (Authorization Code + PKCE, no implicit flow) → user authenticates (+ MFA if org-required) at the IdP → callback with code → Auth service exchanges for tokens server-side.
- **Token lifetimes**: access token (JWT, signed by IdP, org/role claims embedded) — **15 minute** lifetime, kept short deliberately since it's the token used directly for API/WS authorization and short-lived tokens minimize the damage window of a leaked token. Refresh token — **httpOnly, Secure, SameSite=Strict cookie**, 30-day sliding expiration, **rotated on every use** with reuse-detection (if a refresh token is used twice, the entire token family is revoked and the user is forced to re-authenticate — standard mitigation against refresh-token theft/replay).
- **WebSocket auth**: short-lived access token passed at WS handshake (query param or subprotocol header, never a long-lived credential), re-validated on reconnect; a WS session's authorization is re-checked against current RBAC state periodically (not just once at connect) so a mid-session role downgrade/org removal takes effect promptly rather than only at next token refresh.
- **Service-to-service** (within the cluster): mutual TLS or NATS's built-in account/user credential system, not shared static API keys.

### 8.3 GDPR data-subject request support without special-casing every table

The multi-tenant `org_id` discipline (§5.2) is deliberately mirrored by a **`user_id` foreign-key discipline**: every table that stores user-generated content has a non-nullable `user_id` (or is reachable via one join, e.g., `Reaction.user_id`, `Attachment.uploaded_by`). This uniform convention is what makes export/delete generic rather than bespoke per table:

- **Export**: a single admin-triggered job introspects the schema for all tables with a `user_id` (or `author_id`/`uploaded_by`, aliased consistently) column, runs a parameterized `SELECT * WHERE user_id = $1` across each, and serializes to a structured bundle (JSON + referenced object-storage files fetched by their key) — because the convention is uniform, adding a new feature/table automatically participates in export without a code change to the export job itself, only a naming-convention check in CI (a lint rule verifies new user-owned tables include the expected column).
- **Delete ("right to erasure")**: same table-introspection approach drives deletion, with a policy distinction per data class: content the user authored in a **shared context** (chat messages read by others, whiteboard contributions) is **anonymized** (author reference replaced with a "deleted user" placeholder, content optionally retained per org's legal-hold policy) rather than hard-deleted, since erasing shared conversational context wholesale would corrupt other users' data; content that is **exclusively the user's own** (their profile, their private docs, their uploaded avatar, their calendar links) is hard-deleted, including the corresponding object-storage blobs and their entries in the recording-retention job's deletion path (§6.4) reused here for consistency.
- **Audit trail exception**: `AuditLogEntry` rows referencing the deleted user are retained (legally required audit integrity) but the *personally identifying detail* within them is redacted to the user ID + action type, not exempted from GDPR wholesale but handled via documented "legitimate interest / legal obligation" basis, which is the standard GDPR-compliant pattern for audit logs.
- This entire flow is exposed via `/api/v1/admin/users/{id}/export` and `/api/v1/admin/users/{id}/delete` (org-admin-gated, with a confirmation/cooldown step), plus a self-service `/api/v1/users/me/export` for the individual data-subject request path.

---

## 9. Scalability Roadmap

### 9.1 Tiering table

| Tier | Trigger (metric/threshold) | What changes | What does NOT change |
|---|---|---|---|
| **Tier 0 (current design)** | 10–50 concurrent users, single VPS | — | — |
| **Tier 1: Vertical resize** | Sustained CPU >70% (5-min avg) on the reference box, OR RAM headroom <10% (per §2.6's tight 4GB margin), OR p95 media-connect latency creeping toward the 150ms budget | Resize the same VPS to a larger instance (e.g., 32 vCPU/128GB); pure infra change, zero code/config change; k3s and all services re-request the same relative resource ratios | Application code, data model, deployment topology, API contracts — **nothing** application-layer changes. |
| **Tier 2: Media-layer horizontal scale-out** | `livekit_active_rooms`/CPU on the SFU pod specifically saturates independent of other services (media is the first component to hit its ceiling per §2.6's analysis) | Run multiple LiveKit SFU replicas behind LiveKit's built-in multi-node room-distribution (rooms sharded across SFU instances via its Redis-backed coordination); spatial/proximity "rooms" and formal meeting "rooms" are both just LiveKit rooms, so this scales both use cases identically | Client SDK/protocol unchanged (LiveKit client already speaks to "a room," not "a specific node"); app-tier services unchanged, since they already talk to LiveKit via its API/webhooks, not by assuming single-instance. |
| **Tier 3: DB read replica(s)** | Postgres read QPS or connection count approaching saturation, or read-heavy endpoints (chat scrollback/search, analytics) showing p95 latency growth | Add streaming replica(s); route read-only queries (search, history, analytics) to replicas via connection routing (e.g., PgBouncer/Patroni-aware routing); writes stay on primary | Data model, RLS policies (replicated as-is), API contracts unchanged; app-tier code already separates read/write query paths at the repository layer (a design discipline enforced from Tier 0, at negligible cost, specifically to make this transition config-only later). |
| **Tier 4: Multi-node HA control plane** | Availability requirement moves from 99.5%→99.9% (per §7's conclusion that this requires eliminating the single-VPS fault domain), or total user count approaching ~500+ | Migrate from single-node k3s to a multi-node k3s/k8s cluster (3+ nodes for control-plane quorum); Postgres moves to a managed-HA topology (Patroni + etcd or equivalent) with automatic failover; NATS/MinIO run as proper clusters (both natively support this) | Application services are already stateless containers (no in-process session affinity beyond the WS-routing-table pattern already using shared Redis, §6.3) — they scale from N=1 to N=many replicas via a k8s `replicas:` field change, not a rewrite. This is the tier where the "no rewrite" promise is actually tested, and it holds specifically because Sections 3, 5, and 6 were designed with shared-nothing app instances from day one. |
| **Tier 5: Multi-region edge media** | Users/orgs distributed across geographies where a single-region SFU can't hit the <150ms glass-to-glass budget for all participants | Deploy regional LiveKit clusters with selective forwarding between regions (SFU cascading — LiveKit supports multi-region room federation); clients connect to nearest-region media edge while signaling/control-plane can remain centralized or also regionalized depending on data-residency needs | Core app data model and API contracts unchanged; this is purely a media-plane topology change plus a "nearest region" selection step added to the room-join flow. |

### 9.2 Proof of "stateless/scale-ready" application layer

Three deliberate Tier-0 design choices exist *specifically* to make the above table true rather than aspirational:
1. **No in-process session state** — WS-connection-to-user routing lives in Redis (§6.3), not local memory, so any app instance can serve any user's request/socket.
2. **Idempotent, at-least-once event handling everywhere** (§4.4, §6.4) — because events are already designed to tolerate redelivery/multiple-consumer scenarios, adding more consumer instances at scale-out doesn't introduce new correctness bugs.
3. **Read/write query path separation** at the repository layer — even though Tier 0 has only one Postgres instance, the code already asks "is this a read or a write" before issuing a query, so Tier 3's read-replica routing is a connection-string/pool config change, not a refactor.

---

## 10. Explicit Trade-offs & 10x/100x Scale

### 10.1 Corners deliberately cut for the 10–50 user / single-VPS constraint

| Cut corner | Why acceptable at this scale | What it costs |
|---|---|---|
| Single Postgres instance, no automatic failover | 99.5% target tolerates the restart-based RTO in §7 | Not acceptable at 99.9%+ or >~200 users — Tier 3/4 addresses it |
| Single-region deployment | Brief specifies same-region latency budget only; org is presumably one physical office/timezone cluster | Breaks down for geographically distributed teams — Tier 5 |
| No dedicated search infrastructure (Postgres `pg_trgm`/full-text) for chat search | Message volume at this scale (§2.2) is trivial for Postgres FTS | Would need Elasticsearch/Meilisearch/Typesense at high message volume/complex-query needs (100x tier) |
| Coarse-grained services, not fine-grained microservices | Operational simplicity matters more than independent team ownership at this headcount | Re-splitting services at 100x tier is straightforward *because* they're already stateless and event-bus-decoupled — this is a genuine "no rewrite" claim, not just a scale-up of the same monolith |
| No CDN in front of static assets | Single-region user base, small asset footprint | Trivial to add (Tier 1/2 concern) — not a design gap, just deferred because it's a config addition, not architecture |
| One org per node (light multi-tenancy) | Brief reads as single-company deployment | A genuine multi-tenant SaaS offering (many unrelated orgs sharing infra at high density) would want per-org resource quotas/noisy-neighbor isolation beyond what's designed here — RLS solves data isolation, not resource-contention isolation |

### 10.2 What would differ if the starting requirement were "100,000 concurrent users"

- **Media**: single-cluster SFU replaced by a globally distributed SFU mesh with cascading/relay between regional clusters from day one (not bolted on later); would seriously evaluate a purpose-built media infra (e.g., a managed WebRTC infrastructure provider) rather than "self-hosted only," since the *operational* burden of running planet-scale TURN/SFU fleets in-house is a genuinely different problem than the brief's "avoid per-seat SaaS licensing" motivation — at 100K scale the calculus between "avoid vendor lock-in" and "avoid needing a dedicated media-infra team" shifts.
- **Spatial model**: the nearest-N cap and uniform grid (§6.1) still hold conceptually, but the spatial service itself would be sharded by map region across many nodes from the start (consistent hashing on cell coordinates), not a single in-memory service.
- **Event bus**: NATS JetStream may be replaced/augmented by Kafka for the durable-log/analytics-pipeline use cases specifically, once event volume justifies its operational cost (§3.7's rejection rationale inverts at this scale).
- **Database**: single Postgres-with-replicas gives way to sharded Postgres (e.g., Citus) or a purpose-built horizontally-scalable store for the highest-write-volume entities (position/presence), while RBAC/org/billing data likely stays on traditional Postgres since it doesn't need that throughput.
- **Multi-tenancy**: RLS-per-row isolation (fine for hundreds of orgs) would likely be complemented by physical sharding of tenants across database clusters for the largest orgs, to bound blast radius and noisy-neighbor risk — the org_id discipline built in from Tier 0 (§5.2) is exactly what makes that resharding possible without a data-model rewrite.
- **CI/CD**: <10 min commit-to-prod at 100K-user scale requires canary/progressive-delivery (not just rolling update) with automated rollback on live SLO regression, not just health-check-based rollback.
- **What would *not* change**: the fundamental architectural choices — SFU over mesh/MCU, CRDT over OT, event-driven decoupling over synchronous service chains, RLS-enforced org isolation, stateless app-tier — all remain correct at 100,000 users; only their *deployment topology and operational tooling* scale up. That durability is the actual measure of whether this design "has a code-compatible path to scale," per the brief's core constraint.
