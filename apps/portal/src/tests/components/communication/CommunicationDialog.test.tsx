import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/hooks/useCommunication', () => ({
  useCommunications: () => ({ data: [], isLoading: false, error: null }),
  useSendCommunication: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/components/communication/hooks/useCommunicationDialog', () => ({
  getCommunicationIcon: (type: string) => `icon-${type}`,
  useCommunicationDialog: () => ({
    formData: { type: 'email', subject: '', body: '', recipients: { students: [], parents: [], staff: [] } },
    setFormData: vi.fn(),
    step: 1,
    setStep: vi.fn(),
    recipientTab: 'groups',
    setRecipientTab: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    selectedClass: '',
    setSelectedClass: vi.fn(),
    selectedDepartment: '',
    setSelectedDepartment: vi.fn(),
    classes: [],
    departments: [],
    getTotalRecipients: () => 0,
    getFilteredStudents: () => [],
    getFilteredParents: () => [],
    getFilteredStaff: () => [],
    handleRecipientChange: vi.fn(),
    handleSelectAll: vi.fn(),
    handleSelectByClass: vi.fn(),
    handleSelectByDepartment: vi.fn(),
    getRecipientDetails: () => [],
    handleSubmit: vi.fn(),
    createMutation: { isPending: false },
    addRecipientsMutation: { isPending: false },
  }),
}));

vi.mock('@/components/communication/CommunicationComposeForm', () => ({
  CommunicationComposeForm: (props: any) => <div data-testid="compose-form">CommunicationComposeForm</div>,
}));

vi.mock('@/components/communication/CommunicationRecipientSelect', () => ({
  CommunicationRecipientSelect: (props: any) => <div data-testid="recipient-select">CommunicationRecipientSelect</div>,
}));

vi.mock('@/components/communication/CommunicationHistory', () => ({
  CommunicationViewOnly: (props: any) => <div data-testid="view-only">CommunicationViewOnly</div>,
  CommunicationReview: (props: any) => <div data-testid="review">CommunicationReview</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@mui/icons-material/Send', () => ({ default: (props: any) => <span data-testid="send-icon" {...props} /> }));

import { CreateCommunicationDialog } from '@/components/communication/CommunicationDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CreateCommunicationDialog', () => {
  it('renders nothing when open is false', () => {
    const { container } = wrap(<CreateCommunicationDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Create Communication title', () => {
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Communication')).toBeTruthy();
  });

  it('shows CommunicationComposeForm on step 1', () => {
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('compose-form')).toBeTruthy();
  });

  it('shows View Communication title in view-only mode', () => {
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} isViewOnly={true} />);
    expect(screen.getByText('View Communication')).toBeTruthy();
  });

  it('shows CommunicationViewOnly in view-only mode', () => {
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} isViewOnly={true} />);
    expect(screen.getByTestId('view-only')).toBeTruthy();
  });

  it('shows Edit Communication title when communication prop is provided', () => {
    const communication = { id: 'c1', type: 'email', subject: 'Test', body: 'Body', status: 'sent' };
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} communication={communication as any} />);
    expect(screen.getByText('Edit Communication')).toBeTruthy();
  });

  it('shows Cancel button on step 1', () => {
    wrap(<CreateCommunicationDialog open={true} onOpenChange={vi.fn()} />);
    const cancelBtn = screen.getAllByTestId('button').find(b => b.textContent === 'Cancel');
    expect(cancelBtn).toBeTruthy();
  });
});
