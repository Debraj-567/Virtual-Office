// Simple name-entry gate shown before joining the office, so peers see a real display name
// instead of an auto-generated guest id. Real auth (Section H) replaces this later.
import { useState } from 'react';
import type { FormEvent } from 'react';

import { useUserStore } from '../../state/useUserStore';

interface NamePromptProps {
  onConfirm: () => void;
}

// ─────────────────────────────────────────────────────────
// NamePrompt()
// Purpose: collects a display name and stores it in useUserStore before the office/map mounts.
// Reusability: single-use entry gate, rendered once by App before OfficePage.
// ─────────────────────────────────────────────────────────
export function NamePrompt({ onConfirm }: NamePromptProps) {
  const setDisplayName = useUserStore((s) => s.setDisplayName);
  const [name, setName] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed) setDisplayName(trimmed);
    onConfirm();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
      <form
        onSubmit={handleSubmit}
        className="flex w-80 flex-col gap-4 rounded-lg bg-slate-800 p-6 shadow-lg"
      >
        <h1 className="text-lg font-semibold">Enter the Virtual Office</h1>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={24}
          className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          className="rounded bg-emerald-600 px-3 py-2 text-sm font-medium hover:bg-emerald-500"
        >
          Join office
        </button>
      </form>
    </div>
  );
}
