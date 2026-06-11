import type { KeyboardEvent } from "react";

/**
 * Keyboard activation handler for non-interactive elements that carry an
 * onClick (cards, clickable Boxes). Mirrors native button behaviour: Enter or
 * Space fires the supplied action. Pair with role="button" tabIndex={0} so the
 * element is focusable and announced. (audit F-028 / WCAG 2.1.1)
 *
 *   <Box role="button" tabIndex={0} onClick={go} onKeyDown={onActivate(go)} />
 */
export function onActivate(action: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      action();
    }
  };
}
