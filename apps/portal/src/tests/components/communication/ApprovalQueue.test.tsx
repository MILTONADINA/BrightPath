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
vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: () => ({
    pendingApprovals: [],
    reviewApproval: mockReviewApproval,
    isReviewing: false,
    createTemplate: vi.fn(),
    isCreating: false,
    templates: [],
    isLoading: false,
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
  it('renders without crashing', () => {
    const { container } = wrap(<ApprovalQueue />);
    expect(container).toBeTruthy();
  });

  it('shows empty state when no pending approvals', () => {
    wrap(<ApprovalQueue />);
    expect(screen.getByText('No pending approvals')).toBeTruthy();
    expect(screen.getByText('All messages have been reviewed')).toBeTruthy();
  });
});

describe('ApprovalQueue empty state', () => {
  it('shows access time icon in empty state', () => {
    wrap(<ApprovalQueue />);
    expect(screen.getByTestId('access-time-icon')).toBeTruthy();
  });
});
