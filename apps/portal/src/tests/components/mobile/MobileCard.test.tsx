import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { MobileCard } from '@/components/mobile/MobileCard';

describe('MobileCard', () => {
  it('shows the title and children, and no chevron unless showArrow is set', () => {
    const { container } = render(<MobileCard title="Fees due"><span>KES 4,500</span></MobileCard>);
    expect(screen.getByText('Fees due')).toBeInTheDocument();
    expect(screen.getByText('KES 4,500')).toBeInTheDocument();
    expect(container.querySelector('[data-testid="ChevronRightIcon"]')).toBeNull();
  });

  it('shows a chevron when showArrow is set and calls onClick on click and Enter', () => {
    const onClick = vi.fn();
    const { container } = render(<MobileCard title="Attendance" showArrow onClick={onClick}><span>92%</span></MobileCard>);
    expect(container.querySelector('[data-testid="ChevronRightIcon"]')).toBeInTheDocument();
    const card = screen.getByRole('button', { name: /Attendance/ });
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is a focusable button only when it has an onClick', () => {
    const { rerender } = render(<MobileCard title="Attendance"><span>92%</span></MobileCard>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.querySelector('[tabindex="0"]')).toBeNull();
    rerender(<MobileCard title="Attendance" onClick={vi.fn()}><span>92%</span></MobileCard>);
    expect(screen.getByRole('button')).toHaveAttribute('tabindex', '0');
  });
});

