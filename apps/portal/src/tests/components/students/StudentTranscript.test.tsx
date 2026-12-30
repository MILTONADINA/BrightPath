import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/students', () => ({
  fetchStudentTranscriptInfo: vi.fn(),
  fetchStudentTranscriptHistory: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { StudentTranscript } from '@/components/students/StudentTranscript';
import { fetchStudentTranscriptInfo, fetchStudentTranscriptHistory } from '@/lib/api/students';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentTranscript', () => {
  beforeEach(() => {
    vi.mocked(fetchStudentTranscriptInfo).mockResolvedValue(null as never);
    vi.mocked(fetchStudentTranscriptHistory).mockReset().mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } as never);
  });

  it('fetches info and the first history page for the student and shows the empty-record state', async () => {
    wrap(<StudentTranscript studentId="id1" />);
    expect(await screen.findByText('No academic records found.')).toBeInTheDocument();
    expect(fetchStudentTranscriptInfo).toHaveBeenCalledWith('id1');
    expect(fetchStudentTranscriptHistory).toHaveBeenCalledWith('id1', undefined);
    expect(screen.queryByText('Load older records')).toBeNull();
  });

  it('offers the next page when the history is truncated and passes the cursor (INV-TRUTH-004)', async () => {
    vi.mocked(fetchStudentTranscriptInfo).mockResolvedValue(null as never);
    vi.mocked(fetchStudentTranscriptHistory)
      .mockResolvedValueOnce({ data: [{ id: 'g1', subjects: [] }], meta: { total: 2, limit: 1, hasMore: true, nextCursor: 'g1' } } as never)
      .mockResolvedValueOnce({ data: [{ id: 'g2', subjects: [] }], meta: { total: 2, limit: 1, hasMore: false, nextCursor: null } } as never);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><StudentTranscript studentId="id2" /></MemoryRouter>
      </QueryClientProvider>,
    );
    const more = await screen.findByText('Load older records');
    fireEvent.click(more);
    await waitFor(() => expect(fetchStudentTranscriptHistory).toHaveBeenLastCalledWith('id2', 'g1'));
    await waitFor(() => expect(screen.queryByText('Load older records')).toBeNull());
  });
});
