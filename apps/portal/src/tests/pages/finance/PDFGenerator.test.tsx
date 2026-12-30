import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const pdf = vi.hoisted(() => ({
  receipt: { mutate: vi.fn(), isPending: false },
  invoice: { mutate: vi.fn(), isPending: false },
}));
vi.mock('@/hooks/usePdf', () => ({
  useGenerateReceiptPDF: () => pdf.receipt,
  useGenerateInvoicePDF: () => pdf.invoice,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button data-testid="button" onClick={onClick} disabled={disabled}>{children}</button>
  )
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import PDFGenerator from '@/pages/finance/PDFGenerator';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PDFGenerator', () => {
  beforeEach(() => {
    pdf.receipt.mutate.mockClear();
    pdf.invoice.mutate.mockClear();
    pdf.receipt.isPending = false;
    pdf.invoice.isPending = false;
  });

  it('keeps both generate buttons disabled until an id is entered', () => {
    wrap(<PDFGenerator />);
    expect(screen.getByTestId('pageheader').getAttribute('title')).toBe('PDF Generator');
    expect(screen.getByRole('button', { name: /generate receipt pdf/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /generate invoice pdf/i })).toBeDisabled();
  });

  it('generates a receipt PDF for the typed payment id', () => {
    wrap(<PDFGenerator />);
    fireEvent.change(screen.getByPlaceholderText('Enter payment ID...'), { target: { value: 'pay-42' } });
    fireEvent.click(screen.getByRole('button', { name: /generate receipt pdf/i }));
    expect(pdf.receipt.mutate).toHaveBeenCalledWith({ paymentId: 'pay-42' });
    expect(pdf.invoice.mutate).not.toHaveBeenCalled();
  });

  it('generates an invoice PDF for the typed invoice id', () => {
    wrap(<PDFGenerator />);
    fireEvent.change(screen.getByPlaceholderText('Enter invoice ID...'), { target: { value: 'inv-7' } });
    fireEvent.click(screen.getByRole('button', { name: /generate invoice pdf/i }));
    expect(pdf.invoice.mutate).toHaveBeenCalledWith('inv-7');
    expect(pdf.receipt.mutate).not.toHaveBeenCalled();
  });

  it('disables the receipt button and shows progress while a receipt is generating', () => {
    pdf.receipt.isPending = true;
    wrap(<PDFGenerator />);
    fireEvent.change(screen.getByPlaceholderText('Enter payment ID...'), { target: { value: 'pay-42' } });
    expect(screen.getByRole('button', { name: /generate receipt pdf/i })).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });
});
