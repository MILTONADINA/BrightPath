/**
 * Tests for lib/accessibility/focus-management.ts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  trapFocus,
  restoreFocus,
  saveFocus,
  getFocusableElements,
  focusFirst,
  focusLast,
} from '@/lib/accessibility/focus-management';

describe('accessibility/focus-management', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('getFocusableElements', () => {
    it('returns buttons, inputs, links, selects, textareas', () => {
      const container = document.createElement('div');
      container.innerHTML = `
        <button>Btn</button>
        <input type="text" />
        <a href="#">Link</a>
        <select><option>opt</option></select>
        <textarea></textarea>
      `;
      document.body.appendChild(container);
      const elements = getFocusableElements(container);
      expect(elements.length).toBe(5);
    });

    it('excludes disabled buttons', () => {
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

    it('includes elements with tabindex >= 0', () => {
      const container = document.createElement('div');
      const div = document.createElement('div');
      div.setAttribute('tabindex', '0');
      container.appendChild(div);
      document.body.appendChild(container);
      const elements = getFocusableElements(container);
      expect(elements.length).toBe(1);
    });

    it('returns empty array for container with no focusable elements', () => {
      const container = document.createElement('div');
      container.innerHTML = '<p>No interactive elements</p>';
      const elements = getFocusableElements(container);
      expect(elements.length).toBe(0);
    });
  });

  describe('focusFirst', () => {
    it('focuses the first focusable element', () => {
      const container = document.createElement('div');
      const btn1 = document.createElement('button');
      btn1.textContent = 'First';
      const btn2 = document.createElement('button');
      btn2.textContent = 'Second';
      container.appendChild(btn1);
      container.appendChild(btn2);
      document.body.appendChild(container);

      const focusSpy = vi.spyOn(btn1, 'focus');
      focusFirst(container);
      expect(focusSpy).toHaveBeenCalled();
    });

    it('does nothing for empty container', () => {
      const container = document.createElement('div');
      // Should not throw
      expect(() => focusFirst(container)).not.toThrow();
    });
  });

  describe('focusLast', () => {
    it('focuses the last focusable element', () => {
      const container = document.createElement('div');
      const btn1 = document.createElement('button');
      btn1.textContent = 'First';
      const btn2 = document.createElement('button');
      btn2.textContent = 'Last';
      container.appendChild(btn1);
      container.appendChild(btn2);
      document.body.appendChild(container);

      const focusSpy = vi.spyOn(btn2, 'focus');
      focusLast(container);
      expect(focusSpy).toHaveBeenCalled();
    });

    it('does nothing for empty container', () => {
      const container = document.createElement('div');
      expect(() => focusLast(container)).not.toThrow();
    });
  });

  describe('restoreFocus', () => {
    it('calls focus on a valid element', () => {
      vi.useFakeTimers();
      const btn = document.createElement('button');
      btn.textContent = 'Target';
      document.body.appendChild(btn);
      const focusSpy = vi.spyOn(btn, 'focus');
      restoreFocus(btn);
      vi.advanceTimersByTime(10);
      expect(focusSpy).toHaveBeenCalled();
      vi.useRealTimers();
    });

    it('does nothing when element is null', () => {
      expect(() => restoreFocus(null)).not.toThrow();
    });
  });

  describe('saveFocus', () => {
    it('returns a restore function', () => {
      const restore = saveFocus();
      expect(typeof restore).toBe('function');
    });

    it('restore function does not throw when called', () => {
      vi.useFakeTimers();
      const restore = saveFocus();
      expect(() => restore()).not.toThrow();
      vi.advanceTimersByTime(10);
      vi.useRealTimers();
    });
  });

  describe('trapFocus', () => {
    it('returns a cleanup function', () => {
      const container = document.createElement('div');
      const btn = document.createElement('button');
      btn.textContent = 'Only';
      container.appendChild(btn);
      document.body.appendChild(container);

      const cleanup = trapFocus(container);
      expect(typeof cleanup).toBe('function');
      cleanup();
    });

    it('focuses first element on trap', () => {
      const container = document.createElement('div');
      const btn1 = document.createElement('button');
      btn1.textContent = 'First';
      const btn2 = document.createElement('button');
      btn2.textContent = 'Second';
      container.appendChild(btn1);
      container.appendChild(btn2);
      document.body.appendChild(container);

      const focusSpy = vi.spyOn(btn1, 'focus');
      const cleanup = trapFocus(container);
      expect(focusSpy).toHaveBeenCalled();
      cleanup();
    });

    it('cleanup removes event listener without error', () => {
      const container = document.createElement('div');
      const btn = document.createElement('button');
      btn.textContent = 'Btn';
      container.appendChild(btn);
      document.body.appendChild(container);

      const cleanup = trapFocus(container);
      expect(() => cleanup()).not.toThrow();
    });
  });
});
