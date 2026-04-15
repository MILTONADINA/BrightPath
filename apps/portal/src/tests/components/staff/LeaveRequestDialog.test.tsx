import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useLeave', () => ({
  useCreateLeaveRequest: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, type, id, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input id={id} placeholder={placeholder} type={type} data-testid="input" {...rest} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ placeholder, id, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
    <textarea id={id} placeholder={placeholder} data-testid="textarea" {...rest} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: React.ReactNode }) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
}));

import { LeaveRequestDialog } from '@/components/staff/LeaveRequestDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const STAFF_ID = '11111111-2222-3333-4444-555555555555';

describe('LeaveRequestDialog', () => {
  it('renders nothing when open=false', () => {
    const { container } = wrap(<LeaveRequestDialog open={false} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows "Request Leave" title', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Request Leave')).toBeTruthy();
  });

  it('renders Leave Type selector', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Leave Type *')).toBeTruthy();
    expect(screen.getByText('Select leave type')).toBeTruthy();
  });

  it('renders all leave type options', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Annual Leave')).toBeTruthy();
    expect(screen.getByText('Sick Leave')).toBeTruthy();
    expect(screen.getByText('Maternity Leave')).toBeTruthy();
    expect(screen.getByText('Paternity Leave')).toBeTruthy();
    expect(screen.getByText('Bereavement Leave')).toBeTruthy();
    expect(screen.getByText('Study Leave')).toBeTruthy();
    expect(screen.getByText('Unpaid Leave')).toBeTruthy();
    expect(screen.getByText('Other')).toBeTruthy();
  });

  it('renders Start Date input', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Start Date *')).toBeTruthy();
  });

  it('renders End Date input', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('End Date *')).toBeTruthy();
  });

  it('renders Days Requested field', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Days Requested')).toBeTruthy();
  });

  it('shows auto-calculate hint', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Automatically calculated from dates')).toBeTruthy();
  });

  it('renders Reason field', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Reason *')).toBeTruthy();
  });

  it('renders Attachment URL field', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Attachment URL (if applicable)')).toBeTruthy();
  });

  it('renders Cancel and Submit buttons', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Submit Request')).toBeTruthy();
  });
});
