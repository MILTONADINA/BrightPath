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
  Dialog: ({ children, open }: any) => <div data-open={open} data-testid="dialog">{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogTrigger: ({ children }: any) => <div data-testid="trigger">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, maxLength }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} maxLength={maxLength} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

import { TradeFormDialog, DeleteTradeDialog } from '@/components/tvet/TradeFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultTradeProps = {
  isOpen: true,
  onOpenChange: vi.fn(),
  editingTradeName: null,
  formData: { name: '', code: '', trade_category: '' },
  formErrors: {},
  isMutating: false,
  onOpenCreate: vi.fn(),
  onSubmit: vi.fn(),
  onInputChange: vi.fn(),
  onClose: vi.fn(),
};

describe('TradeFormDialog', () => {
  it('renders without crashing', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add New Trade title when not editing', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} />);
    expect(screen.getByText('Add New Trade')).toBeTruthy();
  });

  it('shows Edit Trade title when editing', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} editingTradeName="Electrical" />);
    expect(screen.getByText('Edit Trade')).toBeTruthy();
  });

  it('shows Trade Name label', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} />);
    expect(screen.getByText('Trade Name')).toBeTruthy();
  });

  it('shows Code label', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} />);
    expect(screen.getByText('Code')).toBeTruthy();
  });

  it('shows Category Optional label', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} />);
    expect(screen.getByText('Category (Optional)')).toBeTruthy();
  });

  it('shows Create Trade button when not editing', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} />);
    expect(screen.getByText('Create Trade')).toBeTruthy();
  });

  it('shows Update Trade button when editing', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} editingTradeName="Electrical" />);
    expect(screen.getByText('Update Trade')).toBeTruthy();
  });

  it('shows Saving when isMutating', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} isMutating />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('shows form error for name', () => {
    wrap(<TradeFormDialog {...defaultTradeProps} formErrors={{ name: 'Required' }} />);
    expect(screen.getByText('Required')).toBeTruthy();
  });

  it('calls onInputChange on name change', () => {
    const onInputChange = vi.fn();
    wrap(<TradeFormDialog {...defaultTradeProps} onInputChange={onInputChange} />);
    const input = screen.getByPlaceholderText(/Electrical Installation/i);
    fireEvent.change(input, { target: { value: 'Plumbing' } });
    expect(onInputChange).toHaveBeenCalledWith('name', 'Plumbing');
  });
});

describe('DeleteTradeDialog', () => {
  it('renders when open=true', () => {
    wrap(<DeleteTradeDialog open onOpenChange={vi.fn()} tradeName="Plumbing" isDeleting={false} onConfirm={vi.fn()} />);
    expect(screen.getByText('Confirm Deletion')).toBeTruthy();
  });

  it('shows trade name in description', () => {
    wrap(<DeleteTradeDialog open onOpenChange={vi.fn()} tradeName="Plumbing" isDeleting={false} onConfirm={vi.fn()} />);
    expect(screen.getByText('Plumbing')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<DeleteTradeDialog open onOpenChange={vi.fn()} tradeName="Plumbing" isDeleting={false} onConfirm={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Delete Trade button', () => {
    wrap(<DeleteTradeDialog open onOpenChange={vi.fn()} tradeName="Plumbing" isDeleting={false} onConfirm={vi.fn()} />);
    expect(screen.getByText('Delete Trade')).toBeTruthy();
  });

  it('calls onConfirm when Delete clicked', () => {
    const onConfirm = vi.fn();
    wrap(<DeleteTradeDialog open onOpenChange={vi.fn()} tradeName="Plumbing" isDeleting={false} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByText('Delete Trade'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('shows Deleting when isDeleting', () => {
    wrap(<DeleteTradeDialog open onOpenChange={vi.fn()} tradeName="Plumbing" isDeleting onConfirm={vi.fn()} />);
    expect(screen.getByText('Deleting...')).toBeTruthy();
  });
});
