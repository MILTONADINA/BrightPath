/**
 * FR-007 (BP-GLOBAL-AC-008/009): feature-17 screens have loading, empty,
 * error-with-request-id, offline, denied and disabled states, accessible names
 * and keyboard-operable dialogs; RELEASE.OPERATION.DISABLED is a disabled
 * state discriminated by code, never by status.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ReactElement } from 'react';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/components/staff/ManageRolesDialog', () => ({
  ManageRolesDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog" aria-label="Manage roles" /> : null),
}));

import { EmploymentTabsContainer } from '@/components/staff/employment/EmploymentTabsContainer';
import { PartitionTabs } from '@/components/staff/employment/PartitionTabs';
import { ExitScheduler } from '@/components/staff/employment/ExitScheduler';
import { LinkageReview } from '@/components/staff/employment/LinkageReview';
import { classifyEmploymentError } from '@/components/staff/employment/employmentErrors';

const STAFF = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const EMP = '44444444-4444-4444-8444-444444444444';

function httpError(status: number, code?: string, requestId?: string) {
  return {
    response: {
      status,
      headers: requestId ? { 'x-request-id': requestId } : {},
      data: code ? { success: false, data: null, error: { code, message: 'server text' } } : {},
    },
  };
}

function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}>{ui}</ThemeProvider>
    </QueryClientProvider>,
  );
}

const container = (
  <EmploymentTabsContainer staffId={STAFF} userId={USER} organizationId={ORG}
    personName="Nana Akosua Serwaa Owusu-Ansah wa Kĩmani Ndegwa" />
);

describe('FR-007 feature-17 screen states', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('classifies disabled by code, not status', () => {
    expect(classifyEmploymentError(httpError(404, 'RELEASE.OPERATION.DISABLED')).kind).toBe('disabled');
    expect(classifyEmploymentError(httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE')).kind).toBe('disabled');
    expect(classifyEmploymentError(httpError(404, 'EMPLOYMENT.NOT_FOUND')).kind).toBe('notFound');
    expect(classifyEmploymentError(httpError(404)).kind).toBe('notFound');
    expect(classifyEmploymentError(httpError(503)).kind).toBe('server');
  });

  it('shows only the disabled state while the release disables hr/*', async () => {
    api.get.mockRejectedValueOnce(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    wrap(container);
    expect(await screen.findByTestId('employment-disabled')).toHaveTextContent(/not available in this release/i);
    expect(screen.queryByRole('button', { name: /record employment/i })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('treats 503 RELEASE_AUTHORITY_UNAVAILABLE as disabled too', async () => {
    api.get.mockRejectedValueOnce(httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    wrap(container);
    expect(await screen.findByTestId('employment-disabled')).toBeInTheDocument();
  });

  it('shows loading, then a denied state without content', async () => {
    let reject: (e: unknown) => void = () => {};
    api.get.mockReturnValueOnce(new Promise((_, r) => { reject = r; }));
    wrap(container);
    expect(screen.getByRole('status')).toHaveTextContent(/loading employment records/i);
    reject(httpError(403, 'AUTH.ROLE.INSUFFICIENT'));
    expect(await screen.findByText('You do not have access to this information.')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('shows an error with the request reference and a retry', async () => {
    api.get.mockRejectedValueOnce(httpError(500, 'INTERNAL', 'req-abc-123'));
    wrap(container);
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('req-abc-123')).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('opens a labelled hire dialog that says hiring grants no access and keeps the draft on overlap', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [], meta: { limit: 1, hasMore: false, nextCursor: null } } });
    api.post.mockRejectedValueOnce(httpError(409, 'EMPLOYMENT.VERSION.OVERLAP'));
    wrap(container);
    fireEvent.click(await screen.findByRole('button', { name: /record employment/i }));
    const dialog = await screen.findByRole('dialog', { name: /record employment/i });
    expect(within(dialog).getByText(/grants no access/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /open role grants/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/Owusu-Ansah wa Kĩmani Ndegwa/)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/^start date/i), { target: { value: '2027-01-10' } });
    fireEvent.change(within(dialog).getByLabelText(/proof issued by/i), { target: { value: 'Head office' } });
    fireEvent.change(within(dialog).getByLabelText(/^proof date/i), { target: { value: '2026-12-01' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^record employment$/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already covers these dates/i);
    expect(within(dialog).getByLabelText(/proof issued by/i)).toHaveValue('Head office');
  });

  it('reports success as "no access granted yet"', async () => {
    api.get.mockResolvedValueOnce({ data: { data: [], meta: { limit: 1, hasMore: false, nextCursor: null } } });
    api.post.mockResolvedValueOnce({
      data: { employment: { id: EMP, organization_id: ORG, status: 'active', current_version: 1 }, access_granted: false },
    });
    wrap(container);
    fireEvent.click(await screen.findByRole('button', { name: /record employment/i }));
    const dialog = await screen.findByRole('dialog', { name: /record employment/i });
    fireEvent.change(within(dialog).getByLabelText(/^start date/i), { target: { value: '2027-01-10' } });
    fireEvent.change(within(dialog).getByLabelText(/proof issued by/i), { target: { value: 'Head office' } });
    fireEvent.change(within(dialog).getByLabelText(/^proof date/i), { target: { value: '2026-12-01' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^record employment$/i }));
    expect(await within(dialog).findByText(/no access granted yet/i)).toBeInTheDocument();
  });

  it('hides partition tabs without capability and denies without revealing existence', async () => {
    const { unmount } = wrap(<PartitionTabs staffId={STAFF} heldPartitions={[]} online />);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.getByText(/do not have access to any staff information/i)).toBeInTheDocument();
    unmount();

    api.get.mockRejectedValueOnce(httpError(404, 'EMPLOYMENT.NOT_FOUND'));
    wrap(<PartitionTabs staffId={STAFF} heldPartitions={['contact']} online />);
    expect(screen.getByRole('tab', { name: 'Contact' })).toBeInTheDocument();
    expect(screen.getByText(/recorded in the audit log/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/reason for reading/i), { target: { value: 'Emergency call' } });
    fireEvent.click(screen.getByRole('button', { name: /read contact/i }));
    expect(await screen.findByText('You do not have access to this information.')).toBeInTheDocument();
  });

  it('shows scheduled and cancelled exit states with a fence preview', () => {
    const scheduled = { id: 'x', employment_id: EMP, effective_at: '2027-02-01T09:00:00+03:00', state: 'scheduled' as const };
    const { rerender } = wrap(<ExitScheduler employmentId={EMP} exit={scheduled} online onChange={vi.fn()} />);
    expect(screen.getByText(/exit scheduled/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /what happens at the exit instant/i })).toHaveTextContent(/history is kept/i);
    expect(screen.getByRole('button', { name: /cancel scheduled exit/i })).toBeInTheDocument();
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ThemeProvider theme={lightTheme}>
          <ExitScheduler employmentId={EMP} exit={{ ...scheduled, state: 'cancelled' }} online onChange={vi.fn()} />
        </ThemeProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/nothing was fenced/i)).toBeInTheDocument();
  });

  it('offers linkage proof but no merge control', () => {
    wrap(<LinkageReview organizationId={ORG} online />);
    expect(screen.getByText(/no possible-duplicate signals/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /record verified link/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /merge/i })).toBeNull();
  });
});
