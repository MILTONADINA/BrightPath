import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { StatusBadge } from '@/components/shared/StatusBadge';

describe('StatusBadge', () => {
  it('displays the status text as given', () => {
    render(<StatusBadge status="Overdue" />);
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('colours statuses by meaning: success, warning, danger and neutral differ', () => {
    render(
      <>
        <StatusBadge status="paid" />
        <StatusBadge status="pending" />
        <StatusBadge status="absent" />
        <StatusBadge status="unknown" />
      </>,
    );
    const colour = (t: string) => {
      const chip = screen.getByText(t).closest('.MuiChip-root');
      expect(chip).not.toBeNull();
      return chip ? getComputedStyle(chip).backgroundColor : '';
    };
    const colours = new Set([colour('paid'), colour('pending'), colour('absent'), colour('unknown')]);
    expect(colours.size).toBe(4);
  });

  it('lets an explicit variant override the status mapping', () => {
    render(
      <>
        <StatusBadge status="paid" />
        <StatusBadge status="custom" variant="success" />
        <StatusBadge status="absent" variant="success" />
      </>,
    );
    const colour = (t: string) => {
      const chip = screen.getByText(t).closest('.MuiChip-root');
      expect(chip).not.toBeNull();
      return chip ? getComputedStyle(chip).backgroundColor : '';
    };
    expect(colour('custom')).toBe(colour('paid'));
    expect(colour('absent')).toBe(colour('paid'));
  });
});
