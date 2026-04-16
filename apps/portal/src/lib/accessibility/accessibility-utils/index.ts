/**
 * Accessibility Utilities
 * Comprehensive accessibility testing and validation utilities
 * Ensures WCAG 2.1 AA compliance
 */

export {
  hasAriaLabel,
  isKeyboardAccessible,
  hasFocusIndicator,
  checkColorContrast,
  validateAriaAttributes,
  validateFormLabels,
  validateKeyboardNavigation,
} from "./checks";

export {
  runAccessibilityAudit,
  announceToScreenReader,
  isKeyboardNavigable,
  getFocusableElements,
} from "./audit";
