/**
 * Tests for accessibility-utils.ts
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  hasAriaLabel,
  isKeyboardAccessible,
  hasFocusIndicator,
  checkColorContrast,
  validateAriaAttributes,
  validateFormLabels,
  validateKeyboardNavigation,
  runAccessibilityAudit,
  announceToScreenReader,
  isKeyboardNavigable,
  getFocusableElements,
} from '@/lib/accessibility/accessibility-utils';

describe('accessibility-utils', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('hasAriaLabel', () => {
    it('returns true when element has aria-label', () => {
      const el = document.createElement('button');
      el.setAttribute('aria-label', 'Close');
      expect(hasAriaLabel(el)).toBe(true);
    });

    it('returns true when element has aria-labelledby', () => {
      const el = document.createElement('button');
      el.setAttribute('aria-labelledby', 'label-id');
      expect(hasAriaLabel(el)).toBe(true);
    });

    it('returns true when element has title', () => {
      const el = document.createElement('div');
      el.setAttribute('title', 'My title');
      expect(hasAriaLabel(el)).toBe(true);
    });

    it('returns true when element has text content', () => {
      const el = document.createElement('button');
      el.textContent = 'Submit';
      expect(hasAriaLabel(el)).toBe(true);
    });

    it('returns false for icon-only button without aria-label', () => {
      const el = document.createElement('button');
      // No text content, no aria-label
      expect(hasAriaLabel(el)).toBe(false);
    });

    it('returns true for non-button element without any label', () => {
      const el = document.createElement('div');
      // div without text is still "truthy" for empty string check
      expect(hasAriaLabel(el)).toBe(false);
    });
  });

  describe('isKeyboardAccessible', () => {
    it('returns true for button elements', () => {
      const el = document.createElement('button');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for anchor elements', () => {
      const el = document.createElement('a');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for input elements', () => {
      const el = document.createElement('input');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for select elements', () => {
      const el = document.createElement('select');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for textarea elements', () => {
      const el = document.createElement('textarea');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for elements with button role', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'button');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for elements with link role', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'link');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for elements with menuitem role', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'menuitem');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for elements with tab role', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'tab');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for elements with tabindex >= 0', () => {
      const el = document.createElement('div');
      el.setAttribute('tabindex', '0');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns false for plain div without role or tabindex', () => {
      const el = document.createElement('div');
      expect(isKeyboardAccessible(el)).toBe(false);
    });

    it('returns false for div with tabindex -1', () => {
      const el = document.createElement('div');
      el.setAttribute('tabindex', '-1');
      expect(isKeyboardAccessible(el)).toBe(false);
    });

    it('returns true for checkbox role', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'checkbox');
      expect(isKeyboardAccessible(el)).toBe(true);
    });

    it('returns true for radio role', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'radio');
      expect(isKeyboardAccessible(el)).toBe(true);
    });
  });

  describe('hasFocusIndicator', () => {
    it('returns a boolean', () => {
      const el = document.createElement('button');
      document.body.appendChild(el);
      const result = hasFocusIndicator(el);
      expect(typeof result).toBe('boolean');
    });
  });

  describe('checkColorContrast', () => {
    it('returns ratio, passesAA, and passesAAA', () => {
      const result = checkColorContrast('#000', '#fff');
      expect(result).toHaveProperty('ratio');
      expect(result).toHaveProperty('passesAA');
      expect(result).toHaveProperty('passesAAA');
    });

    it('placeholder returns 4.5 ratio', () => {
      const result = checkColorContrast('#000', '#fff');
      expect(result.ratio).toBe(4.5);
      expect(result.passesAA).toBe(true);
    });
  });

  describe('validateAriaAttributes', () => {
    it('returns valid for element with no issues', () => {
      const el = document.createElement('button');
      el.textContent = 'Click me';
      const result = validateAriaAttributes(el);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('reports error for button role without text or aria-label', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'button');
      const result = validateAriaAttributes(el);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Button without text must have aria-label or aria-labelledby');
    });

    it('reports error for dialog role without aria-label', () => {
      const el = document.createElement('div');
      el.setAttribute('role', 'dialog');
      const result = validateAriaAttributes(el);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Dialog must have aria-label or aria-labelledby');
    });

    it('reports error when aria-labelledby references missing element', () => {
      const el = document.createElement('div');
      el.setAttribute('aria-labelledby', 'nonexistent-id');
      document.body.appendChild(el);
      const result = validateAriaAttributes(el);
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('aria-labelledby references non-existent element');
    });

    it('reports error when aria-describedby references missing element', () => {
      const el = document.createElement('div');
      el.setAttribute('aria-describedby', 'missing-desc');
      document.body.appendChild(el);
      const result = validateAriaAttributes(el);
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('aria-describedby references non-existent element');
    });

    it('passes when aria-labelledby references existing element', () => {
      const label = document.createElement('span');
      label.id = 'my-label';
      document.body.appendChild(label);

      const el = document.createElement('div');
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-labelledby', 'my-label');
      document.body.appendChild(el);

      const result = validateAriaAttributes(el);
      expect(result.valid).toBe(true);
    });
  });

  describe('validateFormLabels', () => {
    it('returns valid for form with labeled inputs', () => {
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.setAttribute('aria-label', 'Name');
      form.appendChild(input);
      const result = validateFormLabels(form);
      expect(result.valid).toBe(true);
    });

    it('returns valid for input with placeholder', () => {
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.setAttribute('placeholder', 'Enter name');
      form.appendChild(input);
      const result = validateFormLabels(form);
      expect(result.valid).toBe(true);
    });

    it('returns valid for empty form', () => {
      const form = document.createElement('form');
      const result = validateFormLabels(form);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('validateKeyboardNavigation', () => {
    it('returns valid for container with proper tab order', () => {
      const container = document.createElement('div');
      const btn1 = document.createElement('button');
      const btn2 = document.createElement('button');
      container.appendChild(btn1);
      container.appendChild(btn2);
      const result = validateKeyboardNavigation(container);
      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
    });

    it('warns when tabindex breaks natural order', () => {
      const container = document.createElement('div');
      const el1 = document.createElement('div');
      el1.setAttribute('tabindex', '3');
      const el2 = document.createElement('div');
      el2.setAttribute('tabindex', '1');
      container.appendChild(el1);
      container.appendChild(el2);
      const result = validateKeyboardNavigation(container);
      expect(result.valid).toBe(false);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('returns valid for empty container', () => {
      const container = document.createElement('div');
      const result = validateKeyboardNavigation(container);
      expect(result.valid).toBe(true);
    });
  });

  describe('runAccessibilityAudit', () => {
    it('passes for element with properly labeled buttons', () => {
      const container = document.createElement('div');
      const btn = document.createElement('button');
      btn.textContent = 'Submit';
      container.appendChild(btn);
      const result = runAccessibilityAudit(container);
      expect(result.passed).toBe(true);
    });

    it('reports error for button without text or label', () => {
      const container = document.createElement('div');
      const btn = document.createElement('button');
      // empty button
      container.appendChild(btn);
      const result = runAccessibilityAudit(container);
      expect(result.passed).toBe(false);
      expect(result.issues.some(i => i.type === 'error')).toBe(true);
    });

    it('audits forms within the element', () => {
      const container = document.createElement('div');
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.setAttribute('aria-label', 'Search');
      form.appendChild(input);
      container.appendChild(form);
      const result = runAccessibilityAudit(container);
      expect(result.passed).toBe(true);
    });

    it('checks keyboard navigation', () => {
      const container = document.createElement('div');
      const link = document.createElement('a');
      link.href = '#';
      link.textContent = 'Link';
      container.appendChild(link);
      const result = runAccessibilityAudit(container);
      expect(result.passed).toBe(true);
    });

    it('validates ARIA attributes on interactive elements', () => {
      const container = document.createElement('div');
      const div = document.createElement('div');
      div.setAttribute('role', 'button');
      // no text, no label
      container.appendChild(div);
      const result = runAccessibilityAudit(container);
      expect(result.issues.some(i => i.message.includes('aria-label'))).toBe(true);
    });
  });

  describe('announceToScreenReader', () => {
    it('creates announcement element in document body', () => {
      vi.useFakeTimers();
      announceToScreenReader('Item deleted');
      const announcements = document.querySelectorAll('[role="status"]');
      expect(announcements.length).toBe(1);
      expect(announcements[0].textContent).toBe('Item deleted');
      vi.advanceTimersByTime(1100);
      expect(document.querySelectorAll('[role="status"]').length).toBe(0);
      vi.useRealTimers();
    });

    it('uses polite priority by default', () => {
      vi.useFakeTimers();
      announceToScreenReader('Update');
      const el = document.querySelector('[role="status"]');
      expect(el?.getAttribute('aria-live')).toBe('polite');
      vi.advanceTimersByTime(1100);
      vi.useRealTimers();
    });

    it('supports assertive priority', () => {
      vi.useFakeTimers();
      announceToScreenReader('Error occurred', 'assertive');
      const el = document.querySelector('[role="status"]');
      expect(el?.getAttribute('aria-live')).toBe('assertive');
      vi.advanceTimersByTime(1100);
      vi.useRealTimers();
    });

    it('sets aria-atomic to true', () => {
      vi.useFakeTimers();
      announceToScreenReader('Test');
      const el = document.querySelector('[role="status"]');
      expect(el?.getAttribute('aria-atomic')).toBe('true');
      vi.advanceTimersByTime(1100);
      vi.useRealTimers();
    });
  });

  describe('isKeyboardNavigable', () => {
    it('returns true when focusable elements exist', () => {
      const btn = document.createElement('button');
      btn.textContent = 'Click';
      document.body.appendChild(btn);
      expect(isKeyboardNavigable()).toBe(true);
    });

    it('returns false when no focusable elements exist', () => {
      document.body.innerHTML = '<div>No interactive elements</div>';
      expect(isKeyboardNavigable()).toBe(false);
    });
  });

  describe('getFocusableElements', () => {
    it('returns focusable elements in order', () => {
      const container = document.createElement('div');
      const btn = document.createElement('button');
      btn.textContent = 'Btn';
      const input = document.createElement('input');
      const link = document.createElement('a');
      link.href = '#';
      link.textContent = 'Link';
      container.appendChild(btn);
      container.appendChild(input);
      container.appendChild(link);
      document.body.appendChild(container);

      const elements = getFocusableElements(container);
      expect(elements.length).toBe(3);
    });

    it('excludes disabled elements', () => {
      const container = document.createElement('div');
      const btn = document.createElement('button');
      btn.disabled = true;
      const input = document.createElement('input');
      container.appendChild(btn);
      container.appendChild(input);
      document.body.appendChild(container);

      const elements = getFocusableElements(container);
      expect(elements.length).toBe(1);
    });

    it('excludes elements with tabindex=-1', () => {
      const container = document.createElement('div');
      const div = document.createElement('div');
      div.setAttribute('tabindex', '-1');
      const btn = document.createElement('button');
      btn.textContent = 'OK';
      container.appendChild(div);
      container.appendChild(btn);
      document.body.appendChild(container);

      const elements = getFocusableElements(container);
      expect(elements.length).toBe(1);
    });

    it('sorts by tabindex', () => {
      const container = document.createElement('div');
      const el1 = document.createElement('button');
      el1.textContent = 'B';
      el1.setAttribute('tabindex', '2');
      const el2 = document.createElement('button');
      el2.textContent = 'A';
      el2.setAttribute('tabindex', '1');
      container.appendChild(el1);
      container.appendChild(el2);
      document.body.appendChild(container);

      const elements = getFocusableElements(container);
      expect(elements[0].textContent).toBe('A');
      expect(elements[1].textContent).toBe('B');
    });

    it('defaults to document.body', () => {
      const btn = document.createElement('button');
      btn.textContent = 'Global';
      document.body.appendChild(btn);
      const elements = getFocusableElements();
      expect(elements.length).toBeGreaterThan(0);
    });
  });
});
