import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/quota/QuotaWarningBanner', () => ({
  QuotaWarningBanner: ({ children, ...props }: any) => <div data-testid="quotawarningbanner" {...props}>{children}</div>
}));

let messagesError: Error | null = null;
const refetchMessages = vi.fn();
vi.mock('@/pages/teacher/hooks/useTeacherMessagesLogic', () => ({
  useTeacherMessagesLogic: () => ({ data: [], isLoading: false, messagesError, refetchMessages })
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: any) => <div data-testid="errorstate">{error.message}<button onClick={retry}>Retry</button></div>
}));

vi.mock('@/pages/teacher/TeacherMessageComposer', () => ({
  TeacherMessageComposer: (props: any) => <div data-testid="TeacherMessageComposer">{props.children || 'TeacherMessageComposer'}</div>
}));

vi.mock('@/pages/teacher/TeacherMessageHistory', () => ({
  TeacherMessageHistory: (props: any) => <div data-testid="TeacherMessageHistory">{props.children || 'TeacherMessageHistory'}</div>
}));

import TeacherMessages from '@/pages/teacher/TeacherMessages';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TeacherMessages', () => {
  beforeEach(() => { messagesError = null; refetchMessages.mockClear(); });
  it('shows the composer and sent history, with no spinner or error, when the mailbox loads', () => {
    wrap(<TeacherMessages />);
    expect(screen.getByTestId('TeacherMessageComposer')).toBeInTheDocument();
    expect(screen.getByTestId('TeacherMessageHistory')).toBeInTheDocument();
    expect(screen.queryByTestId('loadingspinner')).toBeNull();
    expect(screen.queryByTestId('errorstate')).toBeNull();
    expect(refetchMessages).not.toHaveBeenCalled();
  });

  it('surfaces a sent-mail outage before the empty history/composer view', () => {
    messagesError = new Error('sent mailbox offline');
    wrap(<TeacherMessages />);
    expect(screen.getByTestId('errorstate')).toHaveTextContent('sent mailbox offline');
    expect(screen.queryByTestId('TeacherMessageHistory')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry'));
    expect(refetchMessages).toHaveBeenCalledTimes(1);
  });
});
