import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({ formatDistanceToNow: () => '2 hours ago' }));

const mockReviewApproval = vi.fn();
const approvalWire = vi.hoisted(() => ({
  pendingApprovals: [] as unknown[],
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));
vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: () => ({
    ...approvalWire,
    reviewApproval: mockReviewApproval,
    isReviewing: false,
    createTemplate: vi.fn(),
    isCreating: false,
    templates: [],
  }),
}));

vi.mock('@mui/icons-material/AccessTime', () => ({ default: (props: any) => <span data-testid="access-time-icon" {...props} /> }));
vi.mock('@mui/icons-material/Cancel', () => ({ default: (props: any) => <span data-testid="cancel-icon" {...props} /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: (props: any) => <span data-testid="check-circle-icon" {...props} /> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea data-testid="textarea" value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

import { ApprovalQueue } from '@/components/communication/ApprovalQueue';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ApprovalQueue', () => {
  beforeEach(() => {
    approvalWire.pendingApprovals = [];
    approvalWire.isLoading = false;
    approvalWire.error = null;
    approvalWire.refetch.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ApprovalQueue />);
    expect(container).toBeTruthy();
  });

  it('shows empty state when no pending approvals', () => {
    wrap(<ApprovalQueue />);
    expect(screen.getByText('No pending approvals')).toBeTruthy();
    expect(screen.getByText('All messages have been reviewed')).toBeTruthy();
  });

  it('states that a dynamic audience is resolved at send time', () => {
    approvalWire.pendingApprovals = [{
      id: 'approval-1',
      created_at: '2026-08-24T12:00:00.000Z',
      reviewer_role: 'admin',
      communication: { subject: 'Notice', body: 'Hello' },
      requested_by_profile: { full_name: 'School Admin' },
      recipient_count: null,
    }];
    wrap(<ApprovalQueue />);
    expect(screen.getByText('Resolved at send time')).toBeInTheDocument();
    expect(screen.queryByText('0 recipients')).toBeNull();
  });

  it('does not present a failed approvals read as all reviewed', () => {
    approvalWire.error = new Error('approval read failed');
    wrap(<ApprovalQueue />);
    expect(screen.queryByText('All messages have been reviewed')).toBeNull();
  });
});

describe('ApprovalQueue empty state', () => {
  beforeEach(() => {
    approvalWire.pendingApprovals = [];
    approvalWire.isLoading = false;
    approvalWire.error = null;
  });

  it('shows access time icon in empty state', () => {
    wrap(<ApprovalQueue />);
    expect(screen.getByTestId('access-time-icon')).toBeTruthy();
  });
});
