import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

let childrenError: Error | null = null;
let inboxError: Error | null = null;
let sentError: Error | null = null;
vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({ data: [{ id: 'child-1', admission_number: 'A1', profiles: { full_name: 'Ada' } }], isLoading: false, error: childrenError, refetch: vi.fn() })
}));

vi.mock('@/hooks/useMessages', () => ({
  useMessages: ({ type }: { type: string }) => ({ messages: [], isLoading: false, error: type === 'inbox' ? inboxError : sentError, refetch: vi.fn(), sendMessage: vi.fn(), isSending: false })
}));

const parentMessagesApi = vi.hoisted(() => ({ classInfo: vi.fn(), principal: vi.fn() }));
vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: { getSchoolPrincipal: parentMessagesApi.principal, getStudentClassInfo: parentMessagesApi.classInfo }
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

vi.mock('@/pages/parent/ComposeMessageForm', () => ({
  ComposeMessageForm: (props: any) => <div data-testid="ComposeMessageForm">{props.children || 'ComposeMessageForm'}</div>
}));

vi.mock('@/pages/parent/MessageThreadsList', () => ({
  MessageThreadsList: (props: any) => <div data-testid="MessageThreadsList">{props.children || 'MessageThreadsList'}</div>,
  ViewThreadDialog: (props: any) => <div data-testid="ViewThreadDialog">{props.children || 'ViewThreadDialog'}</div>
}));

import ParentMessages from '@/pages/parent/ParentMessages';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ParentMessages', () => {
  beforeEach(() => {
    childrenError = null; inboxError = null; sentError = null;
    parentMessagesApi.classInfo.mockReset().mockResolvedValue({ className: 'Grade 1', subjectTeachers: [] });
    parentMessagesApi.principal.mockReset().mockResolvedValue({ id: 'p1', name: 'Principal' });
  });
  it('auto-selects the only child, loads its class info and the school principal, and shows compose and threads', async () => {
    wrap(<ParentMessages />);
    expect(await screen.findByTestId('ComposeMessageForm')).toBeInTheDocument();
    await vi.waitFor(() => expect(parentMessagesApi.classInfo).toHaveBeenCalledWith('child-1', 's1'));
    expect(parentMessagesApi.principal).toHaveBeenCalledWith('s1');
    expect(screen.getByTestId('MessageThreadsList')).toBeInTheDocument();
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it.each([
    ['children', () => { childrenError = new Error('children offline'); }],
    ['inbox', () => { inboxError = new Error('inbox offline'); }],
    ['sent mail', () => { sentError = new Error('sent offline'); }],
  ])('surfaces a %s read outage before the compose/thread workflow', async (_label, fail) => {
    fail();
    wrap(<ParentMessages />);
    expect(await screen.findByTestId('errorstate')).toBeInTheDocument();
    expect(screen.queryByTestId('ComposeMessageForm')).not.toBeInTheDocument();
  });

  it.each([
    ['class recipients', parentMessagesApi.classInfo],
    ['principal', parentMessagesApi.principal],
  ])('surfaces a %s outage before the compose workflow', async (_label, failingRead) => {
    failingRead.mockRejectedValue(new Error('recipients offline'));
    wrap(<ParentMessages />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('recipients offline');
    expect(screen.queryByTestId('ComposeMessageForm')).not.toBeInTheDocument();
  });
});
