import { useEffect } from 'react';

export interface KeyboardShortcut {
  key: string;
  ctrlOrCmd?: boolean;
  shift?: boolean;
  alt?: boolean;
  callback: () => void;
  description?: string;
}

export function useKeyboardShortcuts(shortcuts: KeyboardShortcut[]) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      shortcuts.forEach(({ key, ctrlOrCmd, shift, alt, callback }) => {
        const isCtrlOrCmd = ctrlOrCmd ? (e.ctrlKey || e.metaKey) : true;
        const isShift = shift ? e.shiftKey : !e.shiftKey;
        const isAlt = alt ? e.altKey : !e.altKey;

        if (
          e.key.toLowerCase() === key.toLowerCase() &&
          isCtrlOrCmd &&
          isShift &&
          isAlt &&
          (!ctrlOrCmd || e.ctrlKey || e.metaKey)
        ) {
          e.preventDefault();
          callback();
        }
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);
}
