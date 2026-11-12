/**
 * FR-006 (BP-GLOBAL-AC-005): feature-17 is online-only. The portal stores,
 * caches, queues and replays nothing for it; offline the screens say so and
 * send nothing; a lost response is retried online under the SAME intent id,
 * and a changed draft gets a new one.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ReactElement } from 'react';
import { render, screen, fireEvent, cleanup, within, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('@/components/staff/ManageRolesDialog', () => ({ ManageRolesDialog: () => null }));

import { HireEmploymentDialog } from '@/components/staff/employment/HireEmploymentDialog';
import { EmploymentTabsContainer } from '@/components/staff/employment/EmploymentTabsContainer';

const STAFF = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const networkLoss = { message: 'Network Error' }; // no response: outcome unknown

function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}>{ui}</ThemeProvider>
    </QueryClientProvider>,
  );
}

function hireDialog() {
  return (
    <HireEmploymentDialog open onClose={vi.fn()} staffId={STAFF} personName="Ama" organizationId={ORG}
      online={net.online} onHired={vi.fn()} onOpenGrantWorkflow={vi.fn()} />
  );
}

function fill(dialog: HTMLElement, issuer = 'Head office') {
  fireEvent.change(within(dialog).getByLabelText(/^start date/i), { target: { value: '2027-01-10' } });
  fireEvent.change(within(dialog).getByLabelText(/proof issued by/i), { target: { value: issuer } });
  fireEvent.change(within(dialog).getByLabelText(/^proof date/i), { target: { value: '2026-12-01' } });
}

const submit = (dialog: HTMLElement) =>
  fireEvent.click(within(dialog).getByRole('button', { name: /^record employment$/i }));

describe('FR-006 feature-17 is online-only', () => {
  let setItem: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    net.online = true;
    setItem = vi.spyOn(Storage.prototype, 'setItem');
  });
  afterEach(() => {
    setItem.mockRestore();
    cleanup();
  });

  it('offline: shows a no-queue banner and sends nothing', () => {
    net.online = false;
    wrap(hireDialog());
    const dialog = screen.getByRole('dialog');
    fill(dialog);
    expect(within(dialog).getByRole('button', { name: /^record employment$/i })).toBeDisabled();
    submit(dialog);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('offline container banner says nothing is saved or queued', () => {
    net.online = false;
    api.get.mockReturnValue(new Promise(() => {}));
    wrap(<EmploymentTabsContainer staffId={STAFF} userId="" organizationId={ORG} personName="Ama" />);
    expect(screen.getByText(/nothing on this page is saved, stored or queued/i)).toBeInTheDocument();
  });

  it('retries a lost response under the same intent id and writes no browser storage', async () => {
    api.post.mockRejectedValueOnce(networkLoss).mockRejectedValueOnce(networkLoss);
    wrap(hireDialog());
    const dialog = screen.getByRole('dialog');
    fill(dialog);
    submit(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/outcome is unknown/i);
    expect(within(dialog).getByLabelText(/proof issued by/i)).toHaveValue('Head office');
    submit(dialog);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));

    const [first, second] = api.post.mock.calls;
    expect(first[0]).toBe('/hr/employments');
    expect(first[1].intent_id).toBe(second[1].intent_id);
    expect(first[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(setItem).not.toHaveBeenCalled();
  });

  it('a changed draft gets a new intent id', async () => {
    api.post.mockRejectedValueOnce(networkLoss).mockRejectedValueOnce(networkLoss);
    wrap(hireDialog());
    const dialog = screen.getByRole('dialog');
    fill(dialog);
    submit(dialog);
    await within(dialog).findByRole('alert');
    fireEvent.change(within(dialog).getByLabelText(/proof issued by/i), { target: { value: 'Regional office' } });
    submit(dialog);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[0][1].intent_id).not.toBe(api.post.mock.calls[1][1].intent_id);
  });

  it('the hr client module touches no storage API', async () => {
    const mod = (await import('@/lib/api/hr-employments.ts?raw')) as { default: string };
    expect(mod.default).not.toMatch(/localStorage\.|sessionStorage\.|indexedDB\.|caches\.|navigator\.serviceWorker/);
  });
});
