import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@mui/icons-material/Add', () => ({ default: () => <span>+</span> }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => <div data-testid="dialog" data-open={open}>{children}</div>,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogTrigger: ({ children }: any) => <div data-testid="trigger">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: any) => (
    <button onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, type }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} type={type} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

import { PartnerFormDialog } from '@/components/tvet/PartnerFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  company_name: '',
  industry_sector: '',
  contact_person: '',
  contact_email: '',
  contact_phone: '',
  city: '',
  max_attachment_slots: 5,
};

const defaultProps = {
  isOpen: true,
  onOpenChange: vi.fn(),
  isEditing: false,
  formData: defaultFormData,
  formErrors: {},
  isMutating: false,
  onSubmit: vi.fn(),
  onInputChange: vi.fn(),
  onOpenCreate: vi.fn(),
  onClose: vi.fn(),
};

describe('PartnerFormDialog', () => {
  it('renders without crashing', () => {
    wrap(<PartnerFormDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add Industry Partner title when not editing', () => {
    wrap(<PartnerFormDialog {...defaultProps} />);
    expect(screen.getByText('Add Industry Partner')).toBeTruthy();
  });

  it('shows Edit Partner title when editing', () => {
    wrap(<PartnerFormDialog {...defaultProps} isEditing />);
    expect(screen.getByText('Edit Partner')).toBeTruthy();
  });

  it('shows Company Name label', () => {
    wrap(<PartnerFormDialog {...defaultProps} />);
    expect(screen.getByText('Company Name')).toBeTruthy();
  });

  it('shows Email label', () => {
    wrap(<PartnerFormDialog {...defaultProps} />);
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('shows Max Attachment Slots label', () => {
    wrap(<PartnerFormDialog {...defaultProps} />);
    expect(screen.getByText('Max Attachment Slots')).toBeTruthy();
  });

  it('shows Add Partner submit button when not editing', () => {
    wrap(<PartnerFormDialog {...defaultProps} />);
    expect(screen.getAllByText('Add Partner').length).toBeGreaterThan(0);
  });

  it('shows Update Partner submit button when editing', () => {
    wrap(<PartnerFormDialog {...defaultProps} isEditing />);
    expect(screen.getByText('Update Partner')).toBeTruthy();
  });

  it('shows Saving when isMutating', () => {
    wrap(<PartnerFormDialog {...defaultProps} isMutating />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('shows form error for company_name', () => {
    wrap(<PartnerFormDialog {...defaultProps} formErrors={{ company_name: 'Required' }} />);
    expect(screen.getByText('Required')).toBeTruthy();
  });

  it('calls onInputChange on company name change', () => {
    const onInputChange = vi.fn();
    wrap(<PartnerFormDialog {...defaultProps} onInputChange={onInputChange} />);
    const input = screen.getByPlaceholderText(/ABC Industries/i);
    fireEvent.change(input, { target: { value: 'Acme Ltd' } });
    expect(onInputChange).toHaveBeenCalledWith('company_name', 'Acme Ltd');
  });
});
