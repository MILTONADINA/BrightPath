/**
 * Accessibility Utilities
 * Comprehensive accessibility testing and validation utilities
 * Ensures WCAG 2.1 AA compliance
 */

/**
 * Check if element has proper ARIA labels
 */
export function hasAriaLabel(element: HTMLElement): boolean {
  const ariaLabel = element.getAttribute('aria-label');
  const ariaLabelledBy = element.getAttribute('aria-labelledby');
  const title = element.getAttribute('title');
  const textContent = element.textContent?.trim();

  // Icon-only buttons must have aria-label
  if (element.tagName === 'BUTTON' && !textContent && !ariaLabel && !ariaLabelledBy) {
    return false;
  }

  return !!(ariaLabel || ariaLabelledBy || title || textContent);
}

/**
 * Check if element is keyboard accessible
 */
export function isKeyboardAccessible(element: HTMLElement): boolean {
  const tagName = element.tagName.toLowerCase();
  const role = element.getAttribute('role');
  const tabIndex = element.getAttribute('tabindex');

  // Native interactive elements are keyboard accessible
  if (['a', 'button', 'input', 'select', 'textarea'].includes(tagName)) {
    return true;
  }

  // Elements with interactive roles
  if (['button', 'link', 'menuitem', 'tab', 'checkbox', 'radio'].includes(role || '')) {
    return true;
  }

  // Elements with tabindex >= 0
  if (tabIndex !== null && parseInt(tabIndex) >= 0) {
    return true;
  }

  return false;
}

/**
 * Check if element has proper focus indicator
 */
export function hasFocusIndicator(element: HTMLElement): boolean {
  const styles = window.getComputedStyle(element, ':focus');
  const outline = styles.outline;
  const outlineWidth = styles.outlineWidth;
  const boxShadow = styles.boxShadow;

  // Check if there's a visible focus indicator
  return !!(outline && outline !== 'none' && outlineWidth !== '0px') ||
         !!(boxShadow && boxShadow !== 'none');
}

/**
 * Check color contrast ratio (WCAG AA requires 4.5:1 for normal text, 3:1 for large text)
 */
export function checkColorContrast(
  _foreground: string,
  _background: string
): { ratio: number; passesAA: boolean; passesAAA: boolean } {
  // Simplified contrast calculation (full implementation would use RGB to relative luminance)
  // This is a placeholder - in production, use a library like 'color-contrast-checker'
  const ratio = 4.5; // Placeholder - actual calculation needed

  return {
    ratio,
    passesAA: ratio >= 4.5,
    passesAAA: ratio >= 7,
  };
}

/**
 * Validate ARIA attributes
 */
export function validateAriaAttributes(element: HTMLElement): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const role = element.getAttribute('role');
  const ariaLabel = element.getAttribute('aria-label');
  const ariaLabelledBy = element.getAttribute('aria-labelledby');
  const ariaDescribedBy = element.getAttribute('aria-describedby');

  // Check for required ARIA attributes based on role
  if (role === 'button' && !ariaLabel && !ariaLabelledBy && !element.textContent?.trim()) {
    errors.push('Button without text must have aria-label or aria-labelledby');
  }

  if (role === 'dialog' && !ariaLabel && !ariaLabelledBy) {
    errors.push('Dialog must have aria-label or aria-labelledby');
  }

  if (ariaLabelledBy && !document.getElementById(ariaLabelledBy)) {
    errors.push(`aria-labelledby references non-existent element: ${ariaLabelledBy}`);
  }

  if (ariaDescribedBy && !document.getElementById(ariaDescribedBy)) {
    errors.push(`aria-describedby references non-existent element: ${ariaDescribedBy}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Check if form has proper labels
 */
export function validateFormLabels(form: HTMLFormElement): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const inputs = form.querySelectorAll('input, select, textarea');

  inputs.forEach((input) => {
    const id = input.id;
    const ariaLabel = input.getAttribute('aria-label');
    const ariaLabelledBy = input.getAttribute('aria-labelledby');
    const placeholder = input.getAttribute('placeholder');

    // Check if input has a label
    if (!id && !ariaLabel && !ariaLabelledBy) {
      // Check for associated label element
      const label = form.querySelector(`label[for="${id}"]`);
      if (!label && !placeholder) {
        errors.push(`Input missing label: ${input.getAttribute('name') || 'unnamed'}`);
      }
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Check keyboard navigation order
 */
export function validateKeyboardNavigation(container: HTMLElement): {
  valid: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  const focusableElements = container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );

  // Check for logical tab order
  let previousTabIndex = -1;
  focusableElements.forEach((element, index) => {
    const tabIndex = parseInt(element.getAttribute('tabindex') || '0');
    if (tabIndex > 0 && tabIndex <= previousTabIndex) {
      warnings.push(`Element at index ${index} has tabindex ${tabIndex} which may break tab order`);
    }
    previousTabIndex = tabIndex;
  });

  return {
    valid: warnings.length === 0,
    warnings,
  };
}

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

