/**
 * Accessibility Utilities - Audit & Runtime Helpers
 */

import {
  hasAriaLabel,
  hasFocusIndicator,
  isKeyboardAccessible,
  validateAriaAttributes,
  validateFormLabels,
  validateKeyboardNavigation,
} from "./checks";

/**
 * Run comprehensive accessibility audit on a component
 */
export function runAccessibilityAudit(element: HTMLElement): {
  passed: boolean;
  issues: Array<{
    type: 'error' | 'warning';
    message: string;
    element: HTMLElement;
  }>;
} {
  const issues: Array<{
    type: 'error' | 'warning';
    message: string;
    element: HTMLElement;
  }> = [];

  // Check all interactive elements
  const interactiveElements = element.querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"]');

  interactiveElements.forEach((el) => {
    const htmlEl = el as HTMLElement;

    // Check ARIA labels
    if (!hasAriaLabel(htmlEl) && htmlEl.tagName === 'BUTTON' && !htmlEl.textContent?.trim()) {
      issues.push({
        type: 'error',
        message: 'Button without text content must have aria-label',
        element: htmlEl,
      });
    }

    // Check keyboard accessibility
    if (!isKeyboardAccessible(htmlEl) && htmlEl.onclick) {
      issues.push({
        type: 'error',
        message: 'Interactive element must be keyboard accessible',
        element: htmlEl,
      });
    }

    // Check focus indicators
    if (isKeyboardAccessible(htmlEl) && !hasFocusIndicator(htmlEl)) {
      issues.push({
        type: 'warning',
        message: 'Keyboard accessible element should have visible focus indicator',
        element: htmlEl,
      });
    }

    // Validate ARIA attributes
    const ariaValidation = validateAriaAttributes(htmlEl);
    if (!ariaValidation.valid) {
      ariaValidation.errors.forEach((error) => {
        issues.push({
          type: 'error',
          message: error,
          element: htmlEl,
        });
      });
    }
  });

  // Check forms
  const forms = element.querySelectorAll('form');
  forms.forEach((form) => {
    const labelValidation = validateFormLabels(form);
    if (!labelValidation.valid) {
      labelValidation.errors.forEach((error) => {
        issues.push({
          type: 'error',
          message: error,
          element: form,
        });
      });
    }
  });

  // Check keyboard navigation
  const navValidation = validateKeyboardNavigation(element);
  if (!navValidation.valid) {
    navValidation.warnings.forEach((warning) => {
      issues.push({
        type: 'warning',
        message: warning,
        element: element,
      });
    });
  }

  return {
    passed: issues.filter(i => i.type === 'error').length === 0,
    issues,
  };
}

/**
 * Announce to screen readers
 */
export function announceToScreenReader(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const announcement = document.createElement('div');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', priority);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = 'sr-only';
  announcement.textContent = message;

  document.body.appendChild(announcement);

  // Remove after announcement
  setTimeout(() => {
    document.body.removeChild(announcement);
  }, 1000);
}

/**
 * Check if page is keyboard navigable
 */
export function isKeyboardNavigable(): boolean {
  const focusableElements = document.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );

  return focusableElements.length > 0;
}

/**
 * Get focusable elements in order
 */
export function getFocusableElements(container: HTMLElement = document.body): HTMLElement[] {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const elements = Array.from(container.querySelectorAll<HTMLElement>(selector));

  // Sort by tabindex
  return elements.sort((a, b) => {
    const aIndex = parseInt(a.getAttribute('tabindex') || '0');
    const bIndex = parseInt(b.getAttribute('tabindex') || '0');
    return aIndex - bIndex;
  });
}
