import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/hooks/useCommunication', () => ({
  useCommunications: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock('@/components/communication/hooks/useCommunicationDialog', () => ({
  getCommunicationIcon: (type: string) => `icon-${type}`,
  useCommunicationDialog: vi.fn(),
}));

vi.mock('@mui/icons-material/Chat', () => ({ default: (props: any) => <span data-testid="chat-icon" {...props} /> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: (props: any) => <span data-testid="mail-icon" {...props} /> }));
vi.mock('@mui/icons-material/People', () => ({ default: (props: any) => <span data-testid="people-icon" {...props} /> }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

import { CommunicationViewOnly, CommunicationReview } from '@/components/communication/CommunicationHistory';
import type { CommunicationFormData } from '@/components/communication/hooks/useCommunicationDialog/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockFormData: CommunicationFormData = {
  parent_id: null,
  type: 'email',
  subject: 'Test Subject',
  body: 'Test body content',
  recipients: { students: ['s1'], parents: [], staff: [] },
};

describe('CommunicationViewOnly', () => {
  it('renders communication details when communication is provided', () => {
    const communication = {
      id: 'c1',
      type: 'email',
      subject: 'Hello World',
      body: 'This is the body',
      status: 'sent',
    };
    wrap(<CommunicationViewOnly communication={communication as any} />);
    expect(screen.getByText('Hello World')).toBeTruthy();
    expect(screen.getByText('This is the body')).toBeTruthy();
    expect(screen.getByText('EMAIL')).toBeTruthy();
    expect(screen.getByText('sent')).toBeTruthy();
  });

  it('renders type and status labels', () => {
    wrap(<CommunicationViewOnly />);
    expect(screen.getByText('Type')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
  });
});

describe('CommunicationReview', () => {
  it('lists the subject, body and recipient names, and the two Edit buttons return to steps 1 and 2', () => {
    const setStep = vi.fn();
    wrap(
      <CommunicationReview
        formData={mockFormData}
        setStep={setStep}
        getTotalRecipients={() => 1}
        getRecipientDetails={() => [{ name: 'Alice', type: 'student' }]}
      />
    );
    expect(screen.getByText('Test Subject')).toBeTruthy();
    expect(screen.getByText('Test body content')).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
    const [detailsEdit, recipientsEdit] = screen.getAllByText('Edit');
    fireEvent.click(detailsEdit);
    expect(setStep).toHaveBeenLastCalledWith(1);
    fireEvent.click(recipientsEdit);
    expect(setStep).toHaveBeenLastCalledWith(2);
    expect(setStep).toHaveBeenCalledTimes(2);
  });

  it('shows Review & Confirm heading', () => {
    wrap(
      <CommunicationReview
        formData={mockFormData}
        setStep={vi.fn()}
        getTotalRecipients={() => 1}
        getRecipientDetails={() => []}
      />
    );
    expect(screen.getByText('Review & Confirm')).toBeTruthy();
  });

  it('shows total recipients count', () => {
    wrap(
      <CommunicationReview
        formData={mockFormData}
        setStep={vi.fn()}
        getTotalRecipients={() => 5}
        getRecipientDetails={() => []}
      />
    );
    expect(screen.getByText('5 Total Recipients')).toBeTruthy();
  });

  it('shows no-recipients warning when count is 0', () => {
    wrap(
      <CommunicationReview
        formData={mockFormData}
        setStep={vi.fn()}
        getTotalRecipients={() => 0}
        getRecipientDetails={() => []}
      />
    );
    expect(screen.getByText(/No recipients selected/i)).toBeTruthy();
  });

  it('shows message body in review', () => {
    wrap(
      <CommunicationReview
        formData={mockFormData}
        setStep={vi.fn()}
        getTotalRecipients={() => 1}
        getRecipientDetails={() => []}
      />
    );
    expect(screen.getByText('Test body content')).toBeTruthy();
  });

  it('shows recipient details when provided', () => {
    wrap(
      <CommunicationReview
        formData={mockFormData}
        setStep={vi.fn()}
        getTotalRecipients={() => 1}
        getRecipientDetails={() => [{ name: 'Alice Smith', type: 'student' }]}
      />
    );
    expect(screen.getByText('Alice Smith')).toBeTruthy();
  });
});
