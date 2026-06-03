/**
 * Tests for lib/accessibility/keyboard-navigation.ts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  handleArrowKeys,
  handleTableNavigation,
  makeTableNavigable,
} from '@/lib/accessibility/keyboard-navigation';

function makeKeyboardEvent(key: string, extras: Partial<KeyboardEvent> = {}): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extras });
}

function makeItems(count: number): HTMLElement[] {
  return Array.from({ length: count }, (_, i) => {
    const btn = document.createElement('button');
    btn.textContent = `Item ${i}`;
    btn.focus = vi.fn();
    document.body.appendChild(btn);
    return btn;
  });
}

describe('accessibility/keyboard-navigation', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('handleArrowKeys', () => {
    it('returns false for unrecognized key', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('a');
      expect(handleArrowKeys(e, 1, items)).toBe(false);
    });

    it('ArrowDown moves to next item (vertical)', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowDown');
      const handled = handleArrowKeys(e, 0, items, { direction: 'vertical' });
      expect(handled).toBe(true);
      expect(items[1].focus).toHaveBeenCalled();
    });

    it('ArrowUp moves to previous item (vertical)', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowUp');
      const handled = handleArrowKeys(e, 2, items, { direction: 'vertical' });
      expect(handled).toBe(true);
      expect(items[1].focus).toHaveBeenCalled();
    });

    it('ArrowDown at end stays put when loop=false', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowDown');
      handleArrowKeys(e, 2, items, { direction: 'vertical', loop: false });
      // Should not focus items[3] (undefined), items[2].focus not called
      expect(items[0].focus).not.toHaveBeenCalled();
    });

    it('ArrowDown at end wraps when loop=true', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowDown');
      handleArrowKeys(e, 2, items, { direction: 'vertical', loop: true });
      expect(items[0].focus).toHaveBeenCalled();
    });

    it('ArrowUp at start wraps when loop=true', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowUp');
      handleArrowKeys(e, 0, items, { direction: 'vertical', loop: true });
      expect(items[2].focus).toHaveBeenCalled();
    });

    it('ArrowRight works for horizontal direction', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowRight');
      const handled = handleArrowKeys(e, 0, items, { direction: 'horizontal' });
      expect(handled).toBe(true);
      expect(items[1].focus).toHaveBeenCalled();
    });

    it('ArrowLeft works for horizontal direction', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowLeft');
      const handled = handleArrowKeys(e, 2, items, { direction: 'horizontal' });
      expect(handled).toBe(true);
      expect(items[1].focus).toHaveBeenCalled();
    });

    it('Home key moves to first item', () => {
      const items = makeItems(5);
      const e = makeKeyboardEvent('Home');
      const handled = handleArrowKeys(e, 3, items);
      expect(handled).toBe(true);
      expect(items[0].focus).toHaveBeenCalled();
    });

    it('End key moves to last item', () => {
      const items = makeItems(5);
      const e = makeKeyboardEvent('End');
      const handled = handleArrowKeys(e, 0, items);
      expect(handled).toBe(true);
      expect(items[4].focus).toHaveBeenCalled();
    });

    it('Enter key calls onSelect callback', () => {
      const items = makeItems(3);
      const onSelect = vi.fn();
      const e = makeKeyboardEvent('Enter');
      handleArrowKeys(e, 1, items, { onSelect });
      expect(onSelect).toHaveBeenCalledWith(1);
    });

    it('Space key calls onSelect callback', () => {
      const items = makeItems(3);
      const onSelect = vi.fn();
      const e = makeKeyboardEvent(' ');
      handleArrowKeys(e, 2, items, { onSelect });
      expect(onSelect).toHaveBeenCalledWith(2);
    });

    it('ArrowDown does nothing in horizontal-only mode', () => {
      const items = makeItems(3);
      const e = makeKeyboardEvent('ArrowDown');
      const handled = handleArrowKeys(e, 0, items, { direction: 'horizontal' });
      expect(handled).toBe(false);
    });

    it('both direction handles all arrows', () => {
      const items = makeItems(5);
      const eDown = makeKeyboardEvent('ArrowDown');
      const eRight = makeKeyboardEvent('ArrowRight');
      expect(handleArrowKeys(eDown, 1, items, { direction: 'both' })).toBe(true);
      expect(handleArrowKeys(eRight, 1, items, { direction: 'both' })).toBe(true);
    });
  });

  describe('makeTableNavigable', () => {
    it('returns a cleanup function', () => {
      const table = document.createElement('table');
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.textContent = 'Cell';
      tr.appendChild(td);
      tbody.appendChild(tr);
      table.appendChild(tbody);
      document.body.appendChild(table);

      const cleanup = makeTableNavigable(table);
      expect(typeof cleanup).toBe('function');
      cleanup();
    });

    it('sets tabindex on td cells', () => {
      const table = document.createElement('table');
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.textContent = 'A';
      tr.appendChild(td);
      tbody.appendChild(tr);
      table.appendChild(tbody);
      document.body.appendChild(table);

      const cleanup = makeTableNavigable(table);
      expect(td.getAttribute('tabindex')).toBe('0');
      expect(td.getAttribute('role')).toBe('gridcell');
      cleanup();
    });

    it('cleanup removes tabindex and role from cells', () => {
      const table = document.createElement('table');
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.textContent = 'A';
      tr.appendChild(td);
      tbody.appendChild(tr);
      table.appendChild(tbody);
      document.body.appendChild(table);

      const cleanup = makeTableNavigable(table);
      cleanup();
      expect(td.getAttribute('tabindex')).toBeNull();
      expect(td.getAttribute('role')).toBeNull();
    });
  });

  describe('handleTableNavigation', () => {
    function buildTable(rows: number, cols: number): { table: HTMLTableElement; cells: HTMLTableCellElement[][] } {
      const table = document.createElement('table');
      const tbody = document.createElement('tbody');
      const cells: HTMLTableCellElement[][] = [];
      for (let r = 0; r < rows; r++) {
        const tr = document.createElement('tr');
        const rowCells: HTMLTableCellElement[] = [];
        for (let c = 0; c < cols; c++) {
          const td = document.createElement('td');
          td.textContent = `R${r}C${c}`;
          td.focus = vi.fn();
          tr.appendChild(td);
          rowCells.push(td);
        }
        tbody.appendChild(tr);
        cells.push(rowCells);
      }
      table.appendChild(tbody);
      document.body.appendChild(table);
      return { table, cells };
    }

    it('returns false when not in a table', () => {
      const td = document.createElement('td');
      const e = makeKeyboardEvent('ArrowDown');
      expect(handleTableNavigation(e, td)).toBe(false);
    });

    it('ArrowDown moves to next row', () => {
      const { cells } = buildTable(3, 3);
      const e = makeKeyboardEvent('ArrowDown');
      handleTableNavigation(e, cells[0][0]);
      expect(cells[1][0].focus).toHaveBeenCalled();
    });

    it('ArrowRight moves to next column', () => {
      const { cells } = buildTable(2, 3);
      const e = makeKeyboardEvent('ArrowRight');
      handleTableNavigation(e, cells[0][0]);
      expect(cells[0][1].focus).toHaveBeenCalled();
    });

    it('ArrowLeft moves to previous column', () => {
      const { cells } = buildTable(2, 3);
      const e = makeKeyboardEvent('ArrowLeft');
      handleTableNavigation(e, cells[0][2]);
      expect(cells[0][1].focus).toHaveBeenCalled();
    });

    it('ArrowUp moves to previous row', () => {
      const { cells } = buildTable(3, 2);
      const e = makeKeyboardEvent('ArrowUp');
      handleTableNavigation(e, cells[2][0]);
      expect(cells[1][0].focus).toHaveBeenCalled();
    });

    it('Home key moves to first cell in row', () => {
      const { cells } = buildTable(2, 4);
      const e = makeKeyboardEvent('Home');
      handleTableNavigation(e, cells[0][3]);
      expect(cells[0][0].focus).toHaveBeenCalled();
    });

    it('End key moves to last cell in row', () => {
      const { cells } = buildTable(2, 4);
      const e = makeKeyboardEvent('End');
      handleTableNavigation(e, cells[0][0]);
      expect(cells[0][3].focus).toHaveBeenCalled();
    });

    it('calls onNavigate callback with new row/col', () => {
      const { cells } = buildTable(3, 3);
      const onNavigate = vi.fn();
      const e = makeKeyboardEvent('ArrowDown');
      handleTableNavigation(e, cells[0][1], onNavigate);
      expect(onNavigate).toHaveBeenCalledWith(1, 1);
    });
  });
});
