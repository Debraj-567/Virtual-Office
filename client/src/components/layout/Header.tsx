// Top app header redesigned to match the mockup's high-fidelity layout.
// Left: 9-dot grid icon and search input.
// Center: Floor selector, Filters dropdown, and SummaSoft Office dropdown.
// Right: real zoom controls, chat icon, notifications with red badge, and the user profile.
import { useSocketConnection } from '../../hooks/useSocketConnection';
import { pickAvatarColor } from '../../pixi/avatarSprite';
import { useUserStore } from '../../state/useUserStore';

interface HeaderProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export function Header({ zoom, onZoomIn, onZoomOut }: HeaderProps) {
  const { userId, displayName } = useUserStore();
  const isConnected = useSocketConnection();

  const avatarColorHex = `#${pickAvatarColor(userId).toString(16).padStart(6, '0')}`;

  return (
    <header className="flex h-14 w-full flex-shrink-0 items-center justify-between border-b border-border bg-white px-4 shadow-sm select-none">
      
      {/* Left side: Grid Logo + Search */}
      <div className="flex items-center gap-3">
        {/* 9-dot grid icon */}
        <div className="grid grid-cols-3 gap-0.5 w-3.5 h-3.5 cursor-pointer text-muted hover:text-ink">
          {[...Array(9)].map((_, i) => (
            <div key={i} className="bg-muted w-1 h-1 rounded-sm" />
          ))}
        </div>
        
        {/* Search */}
        <div className="relative flex items-center">
          <span className="absolute left-2.5 text-[10px] text-muted">🔍</span>
          <input
            type="text"
            placeholder="Search"
            disabled
            title="Search isn't available yet"
            className="w-36 rounded-lg border border-border bg-surface pl-7 pr-2.5 py-1 text-xs text-muted cursor-not-allowed placeholder:text-muted focus:outline-none"
          />
        </div>
      </div>

      {/* Center side: Floor selector, Filters, SummaSoft dropdown */}
      <div className="flex items-center gap-2">
        {/* Floor selector */}
        <div className="flex items-center gap-1.5 text-xs text-muted border border-border rounded-lg px-2.5 py-1">
          <span>Floor 1 of 24</span>
          <button type="button" className="cursor-not-allowed hover:text-ink font-semibold ml-1">‹</button>
          <button type="button" className="cursor-not-allowed hover:text-ink font-semibold">›</button>
        </div>

        {/* Filters */}
        <button
          type="button"
          disabled
          title="Filters aren't available yet"
          className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs text-muted cursor-not-allowed hover:bg-surface"
        >
          <span>Filters</span>
          <span className="text-[8px]">▼</span>
        </button>

        {/* SummaSoft Office dropdown */}
        <div className="flex items-center gap-2 border border-border rounded-lg px-2.5 py-1 text-xs cursor-pointer hover:bg-surface">
          <div className="flex flex-col text-left">
            <span className="font-semibold text-ink leading-tight">SummaSoft Office</span>
            <span className="text-[8px] text-muted leading-tight">Palo Alto, California</span>
          </div>
          <span className="text-[8px] text-muted">▼</span>
        </div>
      </div>

      {/* Right side: Zoom, Chat, Notifications, Profile */}
      <div className="flex items-center gap-3">
        {/* Connection status dot */}
        <div className="flex items-center gap-1 text-[10px] text-muted mr-1">
          <span className={`h-1.5 w-1.5 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`} />
          {isConnected ? 'Online' : 'Offline'}
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out"
            className="flex h-5 w-5 items-center justify-center rounded text-ink transition hover:bg-surface font-semibold"
          >
            −
          </button>
          <span className="w-8 text-center text-[10px] text-muted">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in"
            className="flex h-5 w-5 items-center justify-center rounded text-ink transition hover:bg-surface font-semibold"
          >
            +
          </button>
        </div>

        {/* Chat icon */}
        <button
          type="button"
          className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink text-sm"
        >
          💬
        </button>

        {/* Notifications bell icon with red badge */}
        <button
          type="button"
          className="relative flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-ink text-sm"
        >
          🔔
          <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] font-bold text-white shadow-sm">
            2
          </span>
        </button>

        {/* User profile details */}
        <div className="flex items-center gap-2 border-l border-border pl-3 h-8">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: avatarColorHex }}
          >
            {displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="text-left hidden md:block">
            <p className="text-[10px] font-bold text-ink leading-tight">{displayName}</p>
            <p className="text-[8px] text-muted leading-tight">Program Director</p>
          </div>
        </div>
      </div>

    </header>
  );
}
