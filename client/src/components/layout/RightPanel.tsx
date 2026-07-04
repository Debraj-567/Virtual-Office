// Right-hand info panel: a profile card for the local user plus empty-state sections for
// meetings and topics, ahead of Sections D/E/H wiring up real calendar and chat data.
import { pickAvatarColor } from '../../pixi/avatarSprite';
import { useUserStore } from '../../state/useUserStore';

// ─────────────────────────────────────────────────────────
// RightPanel()
// Purpose: persistent right sidebar giving the layout its final shape — real profile info now,
// honest "nothing here yet" states for meetings/topics rather than fabricated placeholder data.
// Reusability: single app-wide panel, rendered once by OfficePage.
// ─────────────────────────────────────────────────────────
export function RightPanel() {
  const { userId, displayName } = useUserStore();
  const avatarColorHex = `#${pickAvatarColor(userId).toString(16).padStart(6, '0')}`;

  return (
    <aside className="flex w-72 flex-shrink-0 flex-col gap-6 border-l border-slate-200 bg-white p-4">
      <div className="flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white"
          style={{ backgroundColor: avatarColorHex }}
        >
          {displayName.slice(0, 1).toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-800">{displayName}</p>
          <p className="text-xs text-slate-400">You</p>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Meetings</h2>
        <p className="text-xs text-slate-400">
          No meetings yet — scheduled and instant meetings will show up here.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Topics</h2>
        <p className="text-xs text-slate-400">Topics will appear here once team chat is enabled.</p>
      </section>
    </aside>
  );
}
