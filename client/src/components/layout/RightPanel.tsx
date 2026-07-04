// Right-hand info panel: a profile card for the local user plus sections for meetings and
// topics, ahead of Sections D/E/H wiring up real calendar and chat data.
import { useSocketConnection } from '../../hooks/useSocketConnection';
import { pickAvatarColor } from '../../pixi/avatarSprite';
import { useUserStore } from '../../state/useUserStore';

// Generic default channel names (Slack/Discord-style) — a plausible starting state for a fresh
// workspace, not fabricated activity data. Real topics arrive with team chat in Section E.
const DEFAULT_TOPICS = ['General', 'Announcements', 'Random'];

// ─────────────────────────────────────────────────────────
// RightPanel()
// Purpose: persistent right sidebar giving the layout its final shape — real profile info now,
// honest "nothing here yet" states for meetings rather than fabricated placeholder data.
// Reusability: single app-wide panel, rendered once by OfficePage.
// ─────────────────────────────────────────────────────────
export function RightPanel() {
  const { userId, displayName } = useUserStore();
  const isConnected = useSocketConnection();
  const avatarColorHex = `#${pickAvatarColor(userId).toString(16).padStart(6, '0')}`;

  return (
    <aside className="flex w-80 flex-shrink-0 flex-col gap-8 border-l border-border bg-white p-6">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold text-white"
            style={{ backgroundColor: avatarColorHex }}
          >
            {displayName.slice(0, 1).toUpperCase()}
          </div>
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
              isConnected ? 'bg-emerald-500' : 'bg-red-500'
            }`}
          />
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">{displayName}</p>
          <p className="text-xs text-muted">{isConnected ? 'Connected' : 'Disconnected'}</p>
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-ink">Meetings</h2>
        <div className="rounded-2xl border border-dashed border-border p-4 text-center">
          <p className="text-xs text-muted">
            No meetings yet — scheduled and instant meetings will show up here.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold text-ink">Topics</h2>
        <div className="flex flex-wrap gap-2">
          {DEFAULT_TOPICS.map((topic) => (
            <span
              key={topic}
              className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted"
            >
              {topic}
            </span>
          ))}
        </div>
      </section>
    </aside>
  );
}
