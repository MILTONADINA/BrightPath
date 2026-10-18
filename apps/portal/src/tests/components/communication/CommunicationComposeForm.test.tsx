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

// Mock the hook module type - useCommunicationDialog is in a local hooks file
vi.mock('@/components/communication/hooks/useCommunicationDialog', () => ({
  getCommunicationIcon: (type: string) => `icon-${type}`,
  useCommunicationDialog: vi.fn(),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, ...props }: any) => (
    <textarea data-testid={`textarea-${id || 'field'}`} value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid={`select-item-${value}`} {...props}>{children}</div>,
}));

import { CommunicationComposeForm } from '@/components/communication/CommunicationComposeForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockFormData = {
  type: 'email',
  subject: '',
  body: '',
  recipients: { students: [], parents: [], staff: [] },
};

describe('CommunicationComposeForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows Communication Details heading', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByText('Communication Details')).toBeTruthy();
  });

  it('renders the type select', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('renders the subject input', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-subject')).toBeTruthy();
  });

  it('renders the body textarea', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByTestId('textarea-body')).toBeTruthy();
  });

  it('shows subject placeholder text', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByPlaceholderText('Enter subject (optional for SMS)')).toBeTruthy();
  });

  it('shows body placeholder text', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByPlaceholderText('Enter your message content...')).toBeTruthy();
  });

  it('shows SMS character warning when type is sms', () => {
    const smsFormData = { ...mockFormData, type: 'sms' };
    wrap(<CommunicationComposeForm formData={smsFormData as any} setFormData={vi.fn()} />);
    expect(screen.getByText('SMS messages should be under 160 characters')).toBeTruthy();
  });

  it('does not show SMS warning when type is email', () => {
    wrap(<CommunicationComposeForm formData={mockFormData as any} setFormData={vi.fn()} />);
    const warning = screen.queryByText('SMS messages should be under 160 characters');
    expect(warning).toBeNull();
  });

  it('displays pre-filled subject value', () => {
    const formDataWithSubject = { ...mockFormData, subject: 'Test Subject' };
    wrap(<CommunicationComposeForm formData={formDataWithSubject as any} setFormData={vi.fn()} />);
    const input = screen.getByTestId('input-subject') as HTMLInputElement;
    expect(input.value).toBe('Test Subject');
  });
});
