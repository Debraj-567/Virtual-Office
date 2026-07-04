// Tracks which movement keys (WASD/arrows) are currently held down.
import { useEffect, useRef } from 'react';

export interface DirectionalInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

const KEY_TO_DIRECTION: Record<string, keyof DirectionalInput> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
};

// ─────────────────────────────────────────────────────────
// useKeyboardControls()
// Purpose: listens for WASD/arrow-key press state and exposes it as a mutable ref, so a PIXI
// render/movement loop can read the latest input each frame without triggering React re-renders.
// Reusability: generic directional-input reader — not coupled to PixiJS or any single component,
// safe to reuse for any future keyboard-driven movement.
// ─────────────────────────────────────────────────────────
export function useKeyboardControls(): React.MutableRefObject<DirectionalInput> {
  const inputRef = useRef<DirectionalInput>({ up: false, down: false, left: false, right: false });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[e.key.toLowerCase()];
      if (direction) inputRef.current[direction] = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const direction = KEY_TO_DIRECTION[e.key.toLowerCase()];
      if (direction) inputRef.current[direction] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return inputRef;
}
