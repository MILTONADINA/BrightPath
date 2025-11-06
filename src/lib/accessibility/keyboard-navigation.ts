/**
 * Keyboard Navigation Utilities
 * Provides helpers for accessible keyboard navigation
 */

/**
 * Handle arrow key navigation in a list/grid
 * Returns true if key was handled
 */
export function handleArrowKeys(
  e: KeyboardEvent,
  currentIndex: number,
  items: HTMLElement[],
  options: {
    direction?: 'horizontal' | 'vertical' | 'both';
    loop?: boolean;
    onSelect?: (index: number) => void;
  } = {}
): boolean {
  const { direction = 'vertical', loop = false, onSelect } = options;

  let handled = false;
  let nextIndex = currentIndex;

  switch (e.key) {
    case 'ArrowUp':
      if (direction === 'vertical' || direction === 'both') {
        e.preventDefault();
        nextIndex = currentIndex > 0 ? currentIndex - 1 : (loop ? items.length - 1 : currentIndex);
        handled = true;
      }
      break;
    case 'ArrowDown':
      if (direction === 'vertical' || direction === 'both') {
        e.preventDefault();
        nextIndex = currentIndex < items.length - 1 ? currentIndex + 1 : (loop ? 0 : currentIndex);
        handled = true;
      }
      break;
    case 'ArrowLeft':
      if (direction === 'horizontal' || direction === 'both') {
        e.preventDefault();
        nextIndex = currentIndex > 0 ? currentIndex - 1 : (loop ? items.length - 1 : currentIndex);
        handled = true;
      }
      break;
    case 'ArrowRight':
      if (direction === 'horizontal' || direction === 'both') {
        e.preventDefault();
        nextIndex = currentIndex < items.length - 1 ? currentIndex + 1 : (loop ? 0 : currentIndex);
        handled = true;
      }
      break;
    case 'Home':
      e.preventDefault();
      nextIndex = 0;
      handled = true;
      break;
    case 'End':
      e.preventDefault();
      nextIndex = items.length - 1;
      handled = true;
      break;
    case 'Enter':
    case ' ':
      e.preventDefault();
      if (onSelect) {
        onSelect(currentIndex);
      }
      handled = true;
      break;
  }

  if (handled && nextIndex !== currentIndex && items[nextIndex]) {
    items[nextIndex].focus();
  }

  return handled;
}

/**
 * Handle table navigation with arrow keys
 */
export function handleTableNavigation(
  e: KeyboardEvent,
  currentCell: HTMLTableCellElement,
  onNavigate?: (row: number, col: number) => void
): boolean {
  const table = currentCell.closest('table');
  if (!table) return false;

  const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const currentRow = currentCell.closest('tr');
  if (!currentRow) return false;

  const currentRowIndex = rows.indexOf(currentRow as HTMLTableRowElement);
  const cells = Array.from(currentRow.querySelectorAll<HTMLTableCellElement>('td, th'));
  const currentCellIndex = cells.indexOf(currentCell);

  let handled = false;
  let nextRow = currentRowIndex;
  let nextCol = currentCellIndex;

  switch (e.key) {
    case 'ArrowUp':
      e.preventDefault();
      nextRow = Math.max(0, currentRowIndex - 1);
      handled = true;
      break;
    case 'ArrowDown':
      e.preventDefault();
      nextRow = Math.min(rows.length - 1, currentRowIndex + 1);
      handled = true;
      break;
    case 'ArrowLeft':
      e.preventDefault();
      nextCol = Math.max(0, currentCellIndex - 1);
      handled = true;
      break;
    case 'ArrowRight':
      e.preventDefault();
      nextCol = Math.min(cells.length - 1, currentCellIndex + 1);
      handled = true;
      break;
    case 'Home':
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Ctrl+Home: first cell
        nextRow = 0;
        nextCol = 0;
      } else {
        // Home: first cell in row
        nextCol = 0;
      }
      handled = true;
      break;
    case 'End':
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Ctrl+End: last cell
        nextRow = rows.length - 1;
        nextCol = cells.length - 1;
      } else {
        // End: last cell in row
        nextCol = cells.length - 1;
      }
      handled = true;
      break;
  }

  if (handled) {
    const nextRowElement = rows[nextRow];
    if (nextRowElement) {
      const nextCells = Array.from(nextRowElement.querySelectorAll<HTMLTableCellElement>('td, th'));
      const nextCell = nextCells[nextCol];
      if (nextCell) {
        nextCell.focus();
        if (onNavigate) {
          onNavigate(nextRow, nextCol);
        }
      }
    }
  }

  return handled;
}

/**
 * Make table cells focusable and keyboard navigable
 */
export function makeTableNavigable(table: HTMLTableElement): () => void {
  const cells = Array.from(table.querySelectorAll<HTMLTableCellElement>('td'));

  // Make cells focusable
  cells.forEach(cell => {
    cell.setAttribute('tabindex', '0');
    cell.setAttribute('role', 'gridcell');
  });

  // Add keyboard handlers
  const handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLTableCellElement;
    if (target.tagName === 'TD' || target.tagName === 'TH') {
      handleTableNavigation(e, target);
    }
  };

  table.addEventListener('keydown', handleKeyDown);

  // Return cleanup
  return () => {
    table.removeEventListener('keydown', handleKeyDown);
    cells.forEach(cell => {
      cell.removeAttribute('tabindex');
      cell.removeAttribute('role');
    });
  };
}

