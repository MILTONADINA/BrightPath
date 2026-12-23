import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ cleanup: vi.fn(), makeTableNavigable: vi.fn() }));
vi.mock('@/lib/accessibility/keyboard-navigation', () => ({
  makeTableNavigable: (table: HTMLTableElement) => {
    h.makeTableNavigable(table);
    return h.cleanup;
  },
}));

import { AccessibleTable, TableBody, TableRow, TableCell } from '@/components/ui/accessible-table';

const body = (
  <TableBody>
    <TableRow>
      <TableCell>Alice</TableCell>
    </TableRow>
  </TableBody>
);

describe('AccessibleTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the table as a grid and wires arrow-key navigation to that table element, cleaning up on unmount', () => {
    const { unmount } = render(<AccessibleTable>{body}</AccessibleTable>);
    const grid = screen.getByRole('grid');
    expect(grid.tagName).toBe('TABLE');
    expect(screen.getByRole('cell', { name: 'Alice' })).toBeInTheDocument();
    expect(h.makeTableNavigable).toHaveBeenCalledWith(grid);
    expect(h.cleanup).not.toHaveBeenCalled();
    unmount();
    expect(h.cleanup).toHaveBeenCalledTimes(1);
  });

  it('does not wire keyboard navigation when keyboardNavigable is false', () => {
    render(<AccessibleTable keyboardNavigable={false}>{body}</AccessibleTable>);
    expect(h.makeTableNavigable).not.toHaveBeenCalled();
  });

  it('describes the grid with the description text via aria-describedby', () => {
    render(<AccessibleTable description="Students sorted by admission number">{body}</AccessibleTable>);
    expect(screen.getByRole('grid')).toHaveAccessibleDescription('Students sorted by admission number');
  });

  it('omits aria-describedby when there is no description, and renders the caption text', () => {
    render(<AccessibleTable caption="Class 7A roster">{body}</AccessibleTable>);
    expect(screen.getByRole('grid')).not.toHaveAttribute('aria-describedby');
    expect(screen.getByText('Class 7A roster')).toBeInTheDocument();
  });
});
