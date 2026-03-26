/**
 * Focus Management Utilities
 * Provides helpers for accessible focus management
 */

/**
 * Trap focus within a container element
 * Returns cleanup function to restore focus
 */
export function trapFocus(container: HTMLElement): () => void {
  const focusableElements = container.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  const handleTabKey = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;

    if (e.shiftKey) {
      // Shift + Tab (backwards)
      if (document.activeElement === firstElement) {
        e.preventDefault();
        lastElement?.focus();
      }
    } else {
      // Tab (forwards)
      if (document.activeElement === lastElement) {
        e.preventDefault();
        firstElement?.focus();
      }
    }
  };

  container.addEventListener('keydown', handleTabKey);

  // Focus first element
  firstElement?.focus();

  // Return cleanup function
  return () => {
    container.removeEventListener('keydown', handleTabKey);
  };
}

/**
 * Restore focus to element that triggered an action
 * Useful for modals, dropdowns, etc.
 */
export function restoreFocus(element: HTMLElement | null): void {
  if (element && typeof element.focus === 'function') {
    // Small delay to ensure DOM is ready
    setTimeout(() => {
      element.focus();
    }, 0);
  }
}

/**
 * Save current focus element
 * Returns restore function
 */
export function saveFocus(): () => void {
  const activeElement = document.activeElement as HTMLElement | null;
  return () => restoreFocus(activeElement);
}

/**
 * Get all focusable elements in a container
 */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll<HTMLElement>(selector));
}

/**
 * Focus first element in container
 */
export function focusFirst(container: HTMLElement): void {
  const focusable = getFocusableElements(container);
  focusable[0]?.focus();
}

/**
 * Focus last element in container
 */
export function focusLast(container: HTMLElement): void {
  const focusable = getFocusableElements(container);
  focusable[focusable.length - 1]?.focus();
}

