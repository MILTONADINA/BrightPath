/**
 * Tests for lib/focus-manager.ts
 *
 * Tests saveFocus and restoreFocus stack behaviour.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { saveFocus, restoreFocus } from '@/lib/focus-manager';

describe('lib/focus-manager.ts', () => {
  beforeEach(() => {
    // Drain any lingering stack state by calling restoreFocus until it does nothing
    // (module-level array — clear by popping)
    for (let i = 0; i < 20; i++) restoreFocus();
    vi.clearAllMocks();
  });

  // ===== saveFocus =====
  describe('saveFocus', () => {
    it('pushes activeElement onto the stack when activeElement is HTMLElement', () => {
      const btn = document.createElement('button');
      document.body.appendChild(btn);
      btn.focus();

      saveFocus();

      const focusedSpy = vi.fn();
      btn.addEventListener('focus', focusedSpy);

      // Restoring should re-focus the button
      btn.focus = vi.fn();
      restoreFocus();
      expect(btn.focus).toHaveBeenCalled();

      document.body.removeChild(btn);
    });

    it('does nothing when document.activeElement is not an HTMLElement', () => {
      // Simulate activeElement as the document body (HTMLBodyElement is fine) or null
      Object.defineProperty(document, 'activeElement', {
        value: null,
        configurable: true,
      });
      // Should not throw
      expect(() => saveFocus()).not.toThrow();

      // Restore
      Object.defineProperty(document, 'activeElement', {
        value: document.body,
        configurable: true,
      });
    });

    it('can be called multiple times pushing multiple elements', () => {
      const btn1 = document.createElement('button');
      const btn2 = document.createElement('input');
      btn1.focus = vi.fn();
      btn2.focus = vi.fn();

      // Simulate activeElement as btn1
      Object.defineProperty(document, 'activeElement', { value: btn1, configurable: true });
      saveFocus();

      // Simulate activeElement as btn2
      Object.defineProperty(document, 'activeElement', { value: btn2, configurable: true });
      saveFocus();

      // LIFO: restoreFocus pops btn2 first
      restoreFocus();
      expect(btn2.focus).toHaveBeenCalled();

      restoreFocus();
      expect(btn1.focus).toHaveBeenCalled();

      // Reset
      Object.defineProperty(document, 'activeElement', { value: document.body, configurable: true });
    });
  });

  // ===== restoreFocus =====
  describe('restoreFocus', () => {
    it('does nothing when stack is empty', () => {
      // Should not throw
      expect(() => restoreFocus()).not.toThrow();
    });

    it('calls focus() on the last saved element', () => {
      const btn = document.createElement('button');
      btn.focus = vi.fn();

      Object.defineProperty(document, 'activeElement', { value: btn, configurable: true });
      saveFocus();

      restoreFocus();
      expect(btn.focus).toHaveBeenCalledTimes(1);

      // Reset
      Object.defineProperty(document, 'activeElement', { value: document.body, configurable: true });
    });

    it('pops in LIFO order (last saved = first restored)', () => {
      const first = document.createElement('button');
      const second = document.createElement('button');
      first.focus = vi.fn();
      second.focus = vi.fn();

      Object.defineProperty(document, 'activeElement', { value: first, configurable: true });
      saveFocus();
      Object.defineProperty(document, 'activeElement', { value: second, configurable: true });
      saveFocus();

      restoreFocus();
      expect(second.focus).toHaveBeenCalled();
      expect(first.focus).not.toHaveBeenCalled();

      restoreFocus();
      expect(first.focus).toHaveBeenCalled();

      // Reset
      Object.defineProperty(document, 'activeElement', { value: document.body, configurable: true });
    });

    it('does not call focus after all saved elements are popped', () => {
      const btn = document.createElement('button');
      btn.focus = vi.fn();

      Object.defineProperty(document, 'activeElement', { value: btn, configurable: true });
      saveFocus();
      restoreFocus(); // pops
      restoreFocus(); // empty — should not throw or call focus again
      expect(btn.focus).toHaveBeenCalledTimes(1);

      // Reset
      Object.defineProperty(document, 'activeElement', { value: document.body, configurable: true });
    });
  });
});
