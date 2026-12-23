import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Principal = { id: string; full_name: string; email: string };

const st = vi.hoisted(() => ({
  tenantId: 't1' as string | null,
  toast: vi.fn(),
  fetchEligiblePrincipals: vi.fn(),
  requestPrincipalTransfer: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: st.tenantId ? { id: 'u1', tenant_id: st.tenantId } : null }),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: st.toast }) }));

vi.mock('@/lib/api/owner', () => ({
  fetchEligiblePrincipals: st.fetchEligiblePrincipals,
  requestPrincipalTransfer: st.requestPrincipalTransfer,
}));

import { RequestPrincipalTransfer } from '@/components/owner/RequestPrincipalTransfer';

const amina: Principal = { id: 'p-amina', full_name: 'Amina Okafor', email: 'amina@school.test' };
const kwame: Principal = { id: 'p-kwame', full_name: 'Kwame Mensah', email: 'kwame@school.test' };

function renderIt(currentPrincipalId: string | undefined = 'p-old') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <RequestPrincipalTransfer schoolId="school-9" currentPrincipalId={currentPrincipalId} />
    </QueryClientProvider>,
  );
  return { invalidate };
}

async function openDialog() {
  fireEvent.click(screen.getByRole('button', { name: 'Request Principal Transfer' }));
  return screen.findByRole('dialog');
}

async function choose(dialog: HTMLElement, label: string) {
  fireEvent.mouseDown(within(dialog).getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', { name: label }));
}

beforeEach(() => {
  st.tenantId = 't1';
  st.toast.mockReset();
  st.fetchEligiblePrincipals.mockReset().mockResolvedValue([amina, kwame]);
  st.requestPrincipalTransfer.mockReset().mockResolvedValue(undefined);
});

describe('RequestPrincipalTransfer', () => {
  it('does not fetch eligible principals until the dialog is opened, then fetches for the school', async () => {
    renderIt();
    expect(st.fetchEligiblePrincipals).not.toHaveBeenCalled();
    const dialog = await openDialog();
    expect(within(dialog).getByText('Request Principal Transfer')).toBeInTheDocument();
    await waitFor(() => expect(st.fetchEligiblePrincipals).toHaveBeenCalledWith('school-9'));
  });

  it('does not fetch eligible principals without a tenant', async () => {
    st.tenantId = null;
    renderIt();
    await openDialog();
    expect(st.fetchEligiblePrincipals).not.toHaveBeenCalled();
  });

  it('keeps Submit disabled until a principal is chosen and lists each eligible user', async () => {
    renderIt();
    const dialog = await openDialog();
    expect(within(dialog).getByRole('button', { name: 'Submit Request' })).toBeDisabled();
    fireEvent.mouseDown(within(dialog).getByRole('combobox'));
    expect(await screen.findByRole('option', { name: 'Amina Okafor - amina@school.test' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Kwame Mensah - kwame@school.test' })).toBeInTheDocument();
  });

  it('submits the exact transfer request with trimmed reason, then toasts, closes and invalidates requests', async () => {
    const { invalidate } = renderIt();
    const dialog = await openDialog();
    await waitFor(() => expect(st.fetchEligiblePrincipals).toHaveBeenCalled());
    await choose(dialog, 'Kwame Mensah - kwame@school.test');
    fireEvent.change(within(dialog).getByLabelText('Reason (Optional)'), { target: { value: '  Retirement  ' } });
    expect(st.requestPrincipalTransfer).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Request' }));
    await waitFor(() =>
      expect(st.requestPrincipalTransfer).toHaveBeenCalledWith({
        schoolId: 'school-9',
        currentPrincipalId: 'p-old',
        requestedPrincipalId: 'p-kwame',
        reason: 'Retirement',
      }),
    );
    await waitFor(() => expect(st.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Transfer Request Submitted' })));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['principal-transfer-requests'] });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('omits an empty reason and an absent current principal from the request', async () => {
    renderIt('');
    const dialog = await openDialog();
    await choose(dialog, 'Amina Okafor - amina@school.test');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Request' }));
    await waitFor(() =>
      expect(st.requestPrincipalTransfer).toHaveBeenCalledWith({
        schoolId: 'school-9',
        currentPrincipalId: undefined,
        requestedPrincipalId: 'p-amina',
        reason: undefined,
      }),
    );
  });

  it('shows a destructive error toast with the server message and keeps the dialog open when the request is refused', async () => {
    st.requestPrincipalTransfer.mockRejectedValue(new Error('Forbidden: not the owner'));
    renderIt();
    const dialog = await openDialog();
    await choose(dialog, 'Amina Okafor - amina@school.test');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit Request' }));
    await waitFor(() =>
      expect(st.toast).toHaveBeenCalledWith({ title: 'Error', description: 'Forbidden: not the owner', variant: 'destructive' }),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('Cancel closes the dialog without submitting', async () => {
    renderIt();
    const dialog = await openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(st.requestPrincipalTransfer).not.toHaveBeenCalled();
  });
});
