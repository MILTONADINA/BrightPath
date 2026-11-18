/**
 * US-17.4 / FR-015 (BP-EMPLOYMENT-IDENTITY-LINK-001) Linkage review screen:
 * possible-duplicate signals come from the backend and show only which kind
 * of detail matched; there is no merge control; states empty, pending,
 * verified, denied, disabled and offline render in plain words.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ReactElement } from 'react';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/components/staff/ManageRolesDialog', () => ({ ManageRolesDialog: () => null }));

import { EmploymentTabsContainer } from '@/components/staff/employment/EmploymentTabsContainer';
import { LinkageReview } from '@/components/staff/employment/LinkageReview';
import { listEmploymentLinkages, listPossibleDuplicates, type HrDuplicateSignal, type HrLinkageListItem } from '@/lib/api/hr-employments';
import type { EmploymentError } from '@/components/staff/employment/employmentErrors';

const STAFF_A = '11111111-1111-4111-8111-11111111111a';
const STAFF_B = '11111111-1111-4111-8111-11111111111b';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const EMP = '44444444-4444-4444-8444-444444444444';
const LINK = '55555555-5555-4555-8555-555555555555';

const signal: HrDuplicateSignal = { left_staff_id: STAFF_A, right_staff_id: STAFF_B, matching_classes: ['email', 'name', 'phone', 'national_id'] };
const verifiedLink: HrLinkageListItem = { id: LINK, kind: 'person_employment', scope_kind: 'LEAF', left_ref: STAFF_A, right_ref: EMP, state: 'verified', created_at: null };
const page = <T,>(data: T[]) => ({ data: { data, meta: { limit: 25, hasMore: false, nextCursor: null } } });
const err = (kind: EmploymentError['kind']): EmploymentError => ({ kind, code: null, requestId: null, message: 'Not completed.' });

function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={lightTheme}>{ui}</ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('US-17.4 linkage review', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online.value = true;
  });
  afterEach(() => cleanup());

  it('calls the backend review reads with the school and a bounded limit', async () => {
    api.get.mockResolvedValue(page([]));
    await listPossibleDuplicates({ organizationId: ORG, limit: 500 });
    expect(api.get).toHaveBeenCalledWith('/hr/linkages/possible-duplicates', {
      params: { organization_id: ORG, limit: 100 },
    });
    await listEmploymentLinkages({ organizationId: ORG, state: 'verified', cursor: LINK });
    expect(api.get).toHaveBeenLastCalledWith('/hr/linkages', {
      params: { organization_id: ORG, limit: 25, cursor: LINK, state: 'verified' },
    });
  });

  it('shows the empty state and no merge control', () => {
    wrap(<LinkageReview organizationId={ORG} online signals={{ status: 'ready', data: [] }} linkages={{ status: 'ready', data: [] }} />);
    expect(screen.getByText(/no possible-duplicate signals/i)).toBeInTheDocument();
    expect(screen.getByText(/no links recorded yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /merge/i })).toBeNull();
  });

  it('shows a pending signal naming the matched kinds of detail and still no merge control', () => {
    wrap(<LinkageReview organizationId={ORG} online signals={{ status: 'ready', data: [signal] }} />);
    const list = screen.getByRole('list', { name: /possible duplicates, pending review/i });
    expect(list).toHaveTextContent(/pending review/i);
    expect(list).toHaveTextContent(/email address, name, phone number, national identification number/i);
    expect(list).toHaveTextContent(/nothing has been linked or merged/i);
    expect(screen.queryByRole('button', { name: /merge|combine|link these/i })).toBeNull();
  });

  it('shows verified links from the backend list', () => {
    wrap(<LinkageReview organizationId={ORG} online linkages={{ status: 'ready', data: [verifiedLink] }} />);
    expect(screen.getByRole('list', { name: /verified links/i })).toHaveTextContent(/verified link: person to employment/i);
  });

  it('renders denied, disabled and offline states in plain words', () => {
    const { rerender } = wrap(
      <LinkageReview organizationId={ORG} online signals={{ status: 'error', error: err('denied') }} linkages={{ status: 'error', error: err('disabled') }} />,
    );
    expect(screen.getByText(/you do not have access to this information/i)).toBeInTheDocument();
    expect(screen.getByText(/recorded links is not available in this release/i)).toBeInTheDocument();
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ThemeProvider theme={lightTheme}>
          <LinkageReview organizationId={ORG} online={false} signals={{ status: 'offline' }} linkages={{ status: 'offline' }} />
        </ThemeProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/possible duplicates load when you are back online/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /record verified link/i })).toBeDisabled();
  });

  it('feeds backend signals and recorded links through the tab container', async () => {
    api.get.mockImplementation((url: string) => {
      if (url === '/hr/employments') return Promise.resolve(page([]));
      if (url === '/hr/linkages/possible-duplicates') return Promise.resolve(page([signal]));
      if (url === '/hr/linkages') return Promise.resolve(page([verifiedLink]));
      return Promise.reject(new Error(`unexpected ${url}`));
    });
    wrap(<EmploymentTabsContainer staffId={STAFF_A} userId={USER} organizationId={ORG} personName="Akua Mensah" />);
    fireEvent.click(await screen.findByRole('tab', { name: /linkage review/i }));
    expect(await screen.findByRole('list', { name: /possible duplicates, pending review/i })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: /verified links/i })).toBeInTheDocument();
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/hr/linkages/possible-duplicates', expect.objectContaining({
        params: expect.objectContaining({ organization_id: ORG }),
      })),
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows the disabled state when the review reads are not released', async () => {
    const disabled = { response: { status: 404, headers: {}, data: { success: false, data: null, error: { code: 'RELEASE.OPERATION.DISABLED', message: 'x' } } } };
    api.get.mockImplementation((url: string) =>
      url === '/hr/employments' ? Promise.resolve(page([])) : Promise.reject(disabled),
    );
    wrap(<EmploymentTabsContainer staffId={STAFF_A} userId={USER} organizationId={ORG} personName="Akua Mensah" />);
    fireEvent.click(await screen.findByRole('tab', { name: /linkage review/i }));
    expect(await screen.findByText(/possible-duplicate review is not available in this release/i)).toBeInTheDocument();
    expect(await screen.findByText(/recorded links is not available in this release/i)).toBeInTheDocument();
  });
});
