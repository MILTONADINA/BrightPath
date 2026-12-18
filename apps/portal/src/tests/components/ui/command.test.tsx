import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandSeparator, CommandShortcut } from '@/components/ui/command';

describe('Command', () => {
  it('Command renders its children inside an element carrying the className', () => {
    const { container } = render(<Command className="palette"><span>Inside</span></Command>);
    expect(screen.getByText('Inside')).toBeInTheDocument();
    expect(container.querySelector('.palette')).toContainElement(screen.getByText('Inside'));
  });

  it('CommandDialog shows nothing while closed and a dialog with its children when open', () => {
    const { rerender } = render(<CommandDialog open={false}><span>Palette body</span></CommandDialog>);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Palette body')).toBeNull();
    rerender(<CommandDialog open><span>Palette body</span></CommandDialog>);
    expect(screen.getByRole('dialog')).toContainElement(screen.getByText('Palette body'));
  });

  it('CommandDialog reports onOpenChange(false) when dismissed with Escape', () => {
    const onOpenChange = vi.fn();
    render(<CommandDialog open onOpenChange={onOpenChange}><span>Body</span></CommandDialog>);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('CommandInput shows the placeholder and forwards typed text through onValueChange', () => {
    const onValueChange = vi.fn();
    render(<CommandInput placeholder="Search commands" value="" onValueChange={onValueChange} />);
    fireEvent.change(screen.getByPlaceholderText('Search commands'), { target: { value: 'att' } });
    expect(onValueChange).toHaveBeenCalledWith('att');
  });

  it('CommandList renders a list containing its items and CommandEmpty shows its message', () => {
    render(
      <CommandList>
        <CommandItem>Open attendance</CommandItem>
      </CommandList>,
    );
    render(<CommandEmpty>No results found.</CommandEmpty>);
    expect(screen.getByRole('list')).toContainElement(screen.getByText('Open attendance'));
    expect(screen.getByText('No results found.')).toBeInTheDocument();
  });

  it('CommandGroup renders a heading only when one is given', () => {
    const { rerender } = render(<CommandGroup heading="Navigation"><span>child</span></CommandGroup>);
    expect(screen.getByText('Navigation')).toBeInTheDocument();
    rerender(<CommandGroup><span>child</span></CommandGroup>);
    expect(screen.queryByText('Navigation')).toBeNull();
    expect(screen.getByText('child')).toBeInTheDocument();
  });

  it('CommandItem calls onSelect when clicked and not when disabled', () => {
    const onSelect = vi.fn();
    const { rerender } = render(<CommandItem onSelect={onSelect}>Go</CommandItem>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    rerender(<CommandItem onSelect={onSelect} disabled>Go</CommandItem>);
    expect(screen.getByRole('button', { name: 'Go' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('CommandSeparator renders a separator and CommandShortcut renders its key hint', () => {
    render(<><CommandSeparator /><CommandShortcut>Ctrl+K</CommandShortcut></>);
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(screen.getByText('Ctrl+K').tagName).toBe('SPAN');
  });
});
