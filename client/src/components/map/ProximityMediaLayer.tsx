// Renders a small video/mic tile near each nearby peer's avatar when a LiveKit track is active.
import { useEffect, useRef } from 'react';
import type { RemoteVideoTrack } from 'livekit-client';

import { useProximityStore } from '../../state/useProximityStore';

interface TileProps {
  x: number;
  y: number;
  hasAudio: boolean;
  videoTrack?: RemoteVideoTrack;
}

// ─────────────────────────────────────────────────────────
// ProximityVideoTile()
// Purpose: attaches one peer's LiveKit video track (if any) to a <video> element and positions
// it just above their avatar; falls back to a small mic badge when only audio is active.
// Reusability: internal to ProximityMediaLayer — not used elsewhere.
// ─────────────────────────────────────────────────────────
function ProximityVideoTile({ x, y, hasAudio, videoTrack }: TileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !videoTrack) return;
    videoTrack.attach(el);
    return () => {
      videoTrack.detach(el);
    };
  }, [videoTrack]);

  if (!videoTrack && !hasAudio) return null;

  return (
    <div className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: x, top: y - 60 }}>
      {videoTrack ? (
        <video
          ref={videoRef}
          className="h-12 w-16 rounded-xl border-2 border-white object-cover shadow-card"
          autoPlay
          playsInline
        />
      ) : (
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs shadow-card">
          🎤
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// ProximityMediaLayer()
// Purpose: overlays video/audio-indicator tiles above the map canvas, one per currently-nearby
// peer with an active LiveKit track — positioned using the same world coordinates MapCanvas uses
// (no camera/pan/zoom in this prototype, so world coords map 1:1 to pixel offsets).
// Reusability: single overlay component, mounted once alongside MapCanvas in OfficePage.
// ─────────────────────────────────────────────────────────
export function ProximityMediaLayer() {
  const nearbyPeers = useProximityStore((s) => s.nearbyPeers);
  const peerPositions = useProximityStore((s) => s.peerPositions);
  const peerIds = Object.keys(nearbyPeers);

  if (peerIds.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0">
      {peerIds.map((peerId) => {
        const pos = peerPositions[peerId];
        const info = nearbyPeers[peerId];
        if (!pos) return null;
        return (
          <ProximityVideoTile
            key={peerId}
            x={pos.x}
            y={pos.y}
            hasAudio={info.hasAudio}
            videoTrack={info.videoTrack}
          />
        );
      })}
    </div>
  );
}
