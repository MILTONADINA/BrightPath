import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const { mockEntriesRef, entriesRead } = vi.hoisted(() => ({
  mockEntriesRef: { current: [] as any[] },
  entriesRead: { error: null as unknown, refetch: vi.fn() },
}));

vi.mock('@/hooks/useTvet', () => ({
  useLogbookEntries: () => ({ data: mockEntriesRef.current, isLoading: false, ...entriesRead })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: vi.fn()
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

import AttachmentLogbooks from '@/pages/tvet/AttachmentLogbooks';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttachmentLogbooks', () => {
  beforeEach(() => {
    entriesRead.error = null;
    mockEntriesRef.current = [];
  });
  afterEach(() => vi.useRealTimers());

  it('shows the empty-logbook message alongside zero-entry totals when no entries exist', () => {
    mockEntriesRef.current = [];
    const { getByText, queryByTestId } = wrap(<AttachmentLogbooks />);
    expect(getByText('No logbook entries yet')).toBeInTheDocument();
    expect(getByText('Total Entries')).toBeInTheDocument();
    expect(queryByTestId('error-state')).toBeNull();
  });

  it('derives approval from supervisor sign-off (no supervisor_approved column)', () => {
    // attachment_logbooks has no supervisor_approved column: the "Approved by"
    // comment prefix and a signature url are the sign-off; a plain comment is not.
    mockEntriesRef.current = [
      { id: 'a', attachment_id: 'x', entry_date: '2026-01-01', activities_description: 'A', supervisor_comments: 'Approved by u9' },
      { id: 'b', attachment_id: 'x', entry_date: '2026-01-02', activities_description: 'B', supervisor_signature_url: 'https://sig/1.png' },
      { id: 'c', attachment_id: 'x', entry_date: '2026-01-03', activities_description: 'C', supervisor_comments: 'Needs more detail' },
      { id: 'd', attachment_id: 'x', entry_date: '2026-01-04', activities_description: 'D' },
    ];
    const { container } = wrap(<AttachmentLogbooks />);
    const text = container.textContent || '';
    expect(text).toContain('Approved');
    expect(text).toContain('Pending');
    // 2 of 4 entries are approved.
    expect(text).toContain('2 / 4');
  });

  it('opens with attachment_logbooks.entry_date on the tenant day (INV-TIME-001)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    mockEntriesRef.current = [];
    const { getByText, getAllByTestId } = wrap(<AttachmentLogbooks />);
    fireEvent.click(getByText('Add Entry'));
    const dateInput = getAllByTestId('input').find((node) => node.getAttribute('id') === 'date');
    expect(dateInput).toHaveAttribute('value', '2026-08-22');
  });

  it('renders a retryable error instead of zero logbook facts when entries fail', () => {
    entriesRead.error = new Error('entries unavailable');
    const { getByTestId, queryByText } = wrap(<AttachmentLogbooks />);
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Total Entries')).toBeNull();
    expect(queryByText('No logbook entries yet')).toBeNull();
  });
});
