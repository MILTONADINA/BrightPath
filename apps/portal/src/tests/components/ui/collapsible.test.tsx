import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';

const collapseRoot = (text: string) => screen.getByText(text).closest('.MuiCollapse-root');

describe('Collapsible', () => {
  it('starts collapsed and expands its content when the trigger button is clicked', async () => {
    render(
      <Collapsible>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent><span>Hidden body</span></CollapsibleContent>
      </Collapsible>,
    );
    expect(collapseRoot('Hidden body')).toHaveClass('MuiCollapse-hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    await waitFor(() => expect(collapseRoot('Hidden body')).toHaveClass('MuiCollapse-entered'));
  });

  it('honours defaultOpen and reports each toggle through onOpenChange', () => {
    const onOpenChange = vi.fn();
    render(
      <Collapsible defaultOpen onOpenChange={onOpenChange}>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent><span>Body</span></CollapsibleContent>
      </Collapsible>,
    );
    expect(collapseRoot('Body')).toHaveClass('MuiCollapse-entered');
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('in controlled mode keeps the given open state and only asks the owner to change it', () => {
    const onOpenChange = vi.fn();
    render(
      <Collapsible open={false} onOpenChange={onOpenChange}>
        <CollapsibleTrigger asChild><a href="#x">Toggle</a></CollapsibleTrigger>
        <CollapsibleContent><span>Body</span></CollapsibleContent>
      </Collapsible>,
    );
    fireEvent.click(screen.getByText('Toggle'));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(collapseRoot('Body')).toHaveClass('MuiCollapse-hidden');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
