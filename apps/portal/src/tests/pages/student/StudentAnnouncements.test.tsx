import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  service: {
    getAnnouncements: vi.fn(),
    getStudentMessages: vi.fn(),
    getStudentUnreadMessageCount: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: h.service,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

import StudentAnnouncements from '@/pages/student/StudentAnnouncements';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentAnnouncements', () => {
  beforeEach(() => {
    qc.clear();
    h.service.getAnnouncements.mockReset().mockResolvedValue([]);
    h.service.getStudentMessages.mockReset().mockResolvedValue([]);
    h.service.getStudentUnreadMessageCount.mockReset().mockResolvedValue(0);
  });

  it('requests the tenant announcements and the student\'s messages, then shows both empty states', async () => {
    const { findByText } = wrap(<StudentAnnouncements />);
    expect(await findByText('No announcements yet')).toBeInTheDocument();
    expect(await findByText('No messages yet')).toBeInTheDocument();
    expect(h.service.getAnnouncements).toHaveBeenCalledWith('t1');
    expect(h.service.getStudentMessages).toHaveBeenCalledWith('u1', 't1');
    expect(h.service.getStudentUnreadMessageCount).toHaveBeenCalledWith();
  });

  it('renders a retryable error instead of an empty message feed when messages fail', async () => {
    h.service.getStudentMessages.mockRejectedValue(new Error('messages unavailable'));
    const { findByTestId, queryByText } = wrap(<StudentAnnouncements />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('No messages yet')).toBeNull();
  });

  it('preserves the distinct error state when announcements fail', async () => {
    h.service.getAnnouncements.mockRejectedValue(new Error('announcements unavailable'));
    const { findByTestId, queryByText } = wrap(<StudentAnnouncements />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('No announcements yet')).toBeNull();
  });

  it('renders the authoritative unread aggregate instead of recounting loaded rows', async () => {
    h.service.getStudentMessages.mockResolvedValue([
      { id: 'm1', subject: 'Read', body: 'Body', created_at: '2026-01-01', read_at: '2026-01-02' },
    ]);
    h.service.getStudentUnreadMessageCount.mockResolvedValue(51);
    const { findByText } = wrap(<StudentAnnouncements />);
    expect(await findByText('51 unread')).toBeInTheDocument();
  });
});
