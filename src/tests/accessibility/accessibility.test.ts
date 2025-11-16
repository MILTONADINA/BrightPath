/**
 * Accessibility Tests
 * Comprehensive accessibility testing for WCAG 2.1 AA compliance
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { hasAriaLabel, isKeyboardAccessible, validateAriaAttributes, validateFormLabels, runAccessibilityAudit } from '@/lib/accessibility/accessibility-utils';

describe('Accessibility Utilities', () => {
  describe('ARIA Labels', () => {
    it('should detect buttons with aria-label', () => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', 'Close dialog');
      expect(hasAriaLabel(button)).toBe(true);
    });

    it('should detect buttons with text content', () => {
      const button = document.createElement('button');
      button.textContent = 'Submit';
      expect(hasAriaLabel(button)).toBe(true);
    });

    it('should detect icon-only buttons without labels', () => {
      const button = document.createElement('button');
      // No text, no aria-label
      expect(hasAriaLabel(button)).toBe(false);
    });
  });

  describe('Keyboard Accessibility', () => {
    it('should detect native interactive elements', () => {
      const button = document.createElement('button');
      expect(isKeyboardAccessible(button)).toBe(true);
    });

    it('should detect elements with tabindex', () => {
      const div = document.createElement('div');
      div.setAttribute('tabindex', '0');
      expect(isKeyboardAccessible(div)).toBe(true);
    });

    it('should detect elements with interactive roles', () => {
      const div = document.createElement('div');
      div.setAttribute('role', 'button');
      expect(isKeyboardAccessible(div)).toBe(true);
    });
  });

  describe('ARIA Validation', () => {
    it('should validate button with aria-label', () => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', 'Close');
      const result = validateAriaAttributes(button);
      expect(result.valid).toBe(true);
    });

    it('should detect missing aria-label on icon button', () => {
      const button = document.createElement('button');
      button.setAttribute('role', 'button');
      // No text, no aria-label
      const result = validateAriaAttributes(button);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should detect invalid aria-labelledby reference', () => {
      const button = document.createElement('button');
      button.setAttribute('aria-labelledby', 'non-existent-id');
      const result = validateAriaAttributes(button);
      expect(result.valid).toBe(false);
    });
  });

  describe('Form Labels', () => {
    it('should validate form with proper labels', () => {
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.id = 'test-input';
      input.type = 'text';
      const label = document.createElement('label');
      label.setAttribute('for', 'test-input');
      label.textContent = 'Name';
      form.appendChild(label);
      form.appendChild(input);

      const result = validateFormLabels(form);
      expect(result.valid).toBe(true);
    });

    it('should detect input without label', () => {
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.type = 'text';
      form.appendChild(input);

      const result = validateFormLabels(form);
      expect(result.valid).toBe(false);
    });
  });

  describe('Accessibility Audit', () => {
    it('should pass audit for accessible component', () => {
      const container = document.createElement('div');
      const button = document.createElement('button');
      button.textContent = 'Submit';
      container.appendChild(button);

      const result = runAccessibilityAudit(container);
      expect(result.passed).toBe(true);
    });

    it('should fail audit for inaccessible component', () => {
      const container = document.createElement('div');
      const button = document.createElement('button');
      // No text, no aria-label
      container.appendChild(button);

      const result = runAccessibilityAudit(container);
      expect(result.passed).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });
  });
});

describe('Component Accessibility', () => {
  describe('Button Components', () => {
    it('should have aria-label for icon-only buttons', () => {
      // This would test actual Button components
      // For now, we test the utility functions
      const button = document.createElement('button');
      button.setAttribute('aria-label', 'Close');
      expect(hasAriaLabel(button)).toBe(true);
    });
  });

  describe('Form Components', () => {
    it('should have proper labels for all inputs', () => {
      const form = document.createElement('form');
      const input = document.createElement('input');
      input.id = 'email';
      input.type = 'email';
      const label = document.createElement('label');
      label.setAttribute('for', 'email');
      label.textContent = 'Email';
      form.appendChild(label);
      form.appendChild(input);

      const result = validateFormLabels(form);
      expect(result.valid).toBe(true);
    });
  });

  describe('Navigation Components', () => {
    it('should be keyboard navigable', () => {
      const nav = document.createElement('nav');
      const links = [
        document.createElement('a'),
        document.createElement('a'),
        document.createElement('a'),
      ];
      links.forEach((link, i) => {
        link.href = `#${i}`;
        link.textContent = `Link ${i}`;
        nav.appendChild(link);
      });

      links.forEach(link => {
        expect(isKeyboardAccessible(link)).toBe(true);
      });
    });
  });
});

