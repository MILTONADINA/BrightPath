import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import { axe } from 'jest-axe';

const transport = vi.hoisted(() => ({ get: vi.fn().mockRejectedValue(new Error('refused')) }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: transport }));
import { CurrentTransitionField } from '@/pages/employment/components/CurrentTransitionField';

function mountField() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <main aria-label="Staff status">
        <Button>Previous field</Button>
        <CurrentTransitionField staffId="staff-1" legacyStatus="active" />
        <Button>Next field</Button>
      </main>
    </QueryClientProvider>,
  );
}

describe('J082 actual staff transition field on a refused read', () => {
  it('settles loading to Not available, never a false clear employment history, with axe', async () => {
    const { container } = mountField();
    expect(screen.getByText('Current transition: Loading…')).toBeInTheDocument();
    expect(await screen.findByText('Current transition: Not available')).toBeInTheDocument();
    expect(screen.queryByText(/No exit or change recorded/)).not.toBeInTheDocument();
    expect(transport.get).toHaveBeenCalledWith('/staff/staff-1/employment-transitions/current');
    expect((await axe(container)).violations).toEqual([]);
  });

  it('keeps the unavailable status readable and non-editable in the keyboard order', async () => {
    const user = userEvent.setup();
    mountField();
    await screen.findByText('Current transition: Not available');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Previous field' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next field' })).toHaveFocus();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
