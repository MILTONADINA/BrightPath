import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';

describe('Popover', () => {
  it('keeps content hidden until the trigger is clicked, then opens and reports onOpenChange(true)', () => {
    const onOpenChange = vi.fn();
    render(
      <Popover onOpenChange={onOpenChange}>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent>Filter panel</PopoverContent>
      </Popover>,
    );
    expect(screen.queryByText('Filter panel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.getByText('Filter panel')).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('closes on Escape and reports onOpenChange(false)', async () => {
    const onOpenChange = vi.fn();
    render(
      <Popover onOpenChange={onOpenChange}>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent>Filter panel</PopoverContent>
      </Popover>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.keyDown(screen.getByText('Filter panel'), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByText('Filter panel')).toBeNull());
  });

  it('PopoverTrigger is a keyboard-focusable button that opens on Enter', () => {
    render(
      <Popover>
        <PopoverTrigger>Options</PopoverTrigger>
        <PopoverContent>Options list</PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole('button', { name: 'Options' });
    expect(trigger).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(screen.getByText('Options list')).toBeInTheDocument();
  });

  it('PopoverTrigger asChild uses the child element as the trigger without wrapping it', () => {
    render(
      <Popover>
        <PopoverTrigger asChild>
          <button type="button">Pick date</button>
        </PopoverTrigger>
        <PopoverContent>Calendar</PopoverContent>
      </Popover>,
    );
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Pick date' }));
    expect(screen.getByText('Calendar')).toBeInTheDocument();
  });

  it('PopoverContent renders nothing outside an opened Popover', () => {
    render(<PopoverContent>Orphan content</PopoverContent>);
    expect(screen.queryByText('Orphan content')).toBeNull();
  });
});
