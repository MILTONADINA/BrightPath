import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { Calendar } from '@/components/ui/calendar';

const JAN_2025 = new Date(2025, 0, 1);

describe('Calendar', () => {
  it('shows the requested month caption and a grid of its days', () => {
    render(<Calendar month={JAN_2025} />);
    expect(screen.getByText('January 2025')).toBeInTheDocument();
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: '15' })).toBeInTheDocument();
  });

  it('marks the selected date as selected and no other day', () => {
    render(<Calendar mode="single" month={JAN_2025} selected={new Date(2025, 0, 15)} />);
    expect(screen.getByRole('gridcell', { name: '15' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('gridcell', { name: '14' })).not.toHaveAttribute('aria-selected', 'true');
  });

  it('shows outside days by default and hides them when showOutsideDays is false', () => {
    const { unmount } = render(<Calendar month={JAN_2025} />);
    // January 2025 starts on a Wednesday: Dec 29-31 fill the first week.
    expect(screen.getAllByRole('gridcell', { name: '29' })).toHaveLength(2);
    unmount();

    render(<Calendar month={JAN_2025} showOutsideDays={false} />);
    expect(screen.getAllByRole('gridcell', { name: '29' })).toHaveLength(1);
  });

  it('applies className to the outer wrapper', () => {
    const { container } = render(<Calendar month={JAN_2025} className="test-class" />);
    expect(container.firstElementChild).toHaveClass('test-class');
  });

  it('calls onSelect with the clicked day', () => {
    const onSelect = vi.fn();
    render(<Calendar mode="single" month={JAN_2025} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('gridcell', { name: '10' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toEqual(new Date(2025, 0, 10));
  });

  it('navigates to the next and previous month with the navigation buttons', () => {
    render(<Calendar defaultMonth={JAN_2025} />);
    fireEvent.click(screen.getByRole('button', { name: /next month/i }));
    expect(screen.getByText('February 2025')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /previous month/i }));
    expect(screen.getByText('January 2025')).toBeInTheDocument();
  });
});
