const focusStack: HTMLElement[] = [];

/**
 * Saves the currently focused element to the focus stack.
 * This should be called before opening a modal or dialog.
 */
export function saveFocus(): void {
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    focusStack.push(document.activeElement);
  }
}

/**
 * Restores focus to the last saved element in the focus stack.
 * This should be called after closing a modal or dialog.
 */
export function restoreFocus(): void {
  const lastFocused = focusStack.pop();
  if (lastFocused) {
    lastFocused.focus();
  }
}
