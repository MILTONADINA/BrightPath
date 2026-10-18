import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const mutateAsyncSpy = vi.fn().mockResolvedValue({});
vi.mock('@/hooks/useLeave', () => ({
  useCreateLeaveRequest: () => ({ mutateAsync: mutateAsyncSpy, isPending: false }),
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
  // forwardRef so react-hook-form's register() ref attaches and value reads work
  // when the attachment-stripping submit tests fill and submit the form.
  Input: React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
    ({ placeholder, type, id, ...rest }, ref) => (
      <input ref={ref} id={id} placeholder={placeholder} type={type} data-testid="input" {...rest} />
    ),
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
    ({ placeholder, id, ...rest }, ref) => (
      <textarea ref={ref} id={id} placeholder={placeholder} data-testid="textarea" {...rest} />
    ),
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: { children: React.ReactNode; onValueChange?: (v: string) => void }) => (
    <div data-testid="select">
      <button type="button" data-testid="pick-annual" onClick={() => onValueChange?.('annual')}>
        pick-annual
      </button>
      {children}
    </div>
  ),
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

const STAFF_ID = '11111111-2222-4333-8444-555555555555';

describe('LeaveRequestDialog', () => {
  beforeEach(() => {
    mutateAsyncSpy.mockClear();
  });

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

  it('does not render the retired Attachment URL field', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.queryByText('Attachment URL (if applicable)')).toBeNull();
  });

  it('renders Cancel and Submit buttons', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Submit Request')).toBeTruthy();
  });

  // R38-05: the days field is wired to the backend wire name `total_days`, NOT
  // `days_requested` — the backend DTO whitelist is total_days, and the global
  // forbidNonWhitelisted ValidationPipe 400s on days_requested. (The full submit
  // payload contract — api.post('/staff/leave/requests') carrying total_days and
  // never days_requested — is asserted in tests/hooks/useLeave.test.ts; here we
  // verify the component's form field itself was renamed, robustly, without
  // depending on react-hook-form's uncontrolled-ref reads through the mocked
  // Input.)
  it('R38-05: the days field is registered as total_days, not days_requested', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    const daysField = document.getElementById('total_days') as HTMLInputElement | null;
    expect(daysField).toBeTruthy();
    expect(daysField!.getAttribute('name')).toBe('total_days');
    // the stale wire name must be gone
    expect(document.getElementById('days_requested')).toBeNull();
  });

  // CreateLeaveRequestDto has no attachment_url and the backend rejects unknown
  // keys (forbidNonWhitelisted), so the dialog neither renders nor sends it.
  it('does not render an attachment field', () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);
    expect(document.getElementById('attachment_url')).toBeNull();
  });

  it('submits only CreateLeaveRequestDto fields, never attachment_url', async () => {
    wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);

    fireEvent.click(screen.getByTestId('pick-annual'));
    fireEvent.change(document.getElementById('start_date')!, { target: { value: '2026-07-01' } });
    fireEvent.change(document.getElementById('end_date')!, { target: { value: '2026-07-05' } });
    fireEvent.change(document.getElementById('reason')!, {
      target: { value: 'Family vacation overseas' },
    });

    fireEvent.click(screen.getByText('Submit Request'));

    await waitFor(() => expect(mutateAsyncSpy).toHaveBeenCalledTimes(1));
    const payload = mutateAsyncSpy.mock.calls[0][0];
    expect(Object.keys(payload).sort()).toEqual(
      ['end_date', 'intent_id', 'leave_type', 'reason', 'staff_id', 'start_date', 'total_days'],
    );
    expect(payload.leave_type).toBe('annual');
    expect(payload.staff_id).toBe(STAFF_ID);
  });

  describe('one intent per submission', () => {
    const fillAndSubmit = async (calls: number) => {
      fireEvent.click(screen.getByTestId('pick-annual'));
      fireEvent.change(document.getElementById('start_date')!, { target: { value: '2026-07-01' } });
      fireEvent.change(document.getElementById('end_date')!, { target: { value: '2026-07-05' } });
      fireEvent.change(document.getElementById('reason')!, {
        target: { value: 'Family vacation overseas' },
      });
      fireEvent.click(screen.getByText('Submit Request'));
      await waitFor(() => expect(mutateAsyncSpy).toHaveBeenCalledTimes(calls));
      // let the failed/successful submit settle before the next one
      await waitFor(() => expect(screen.getByText('Submit Request')).toBeTruthy());
    };

    it('reuses the intent_id on a re-submit before success and mints a new one after success', async () => {
      mutateAsyncSpy.mockReset();
      mutateAsyncSpy
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});
      wrap(<LeaveRequestDialog open={true} onOpenChange={vi.fn()} staffId={STAFF_ID} />);

      await fillAndSubmit(1);
      fireEvent.click(screen.getByText('Submit Request'));
      await waitFor(() => expect(mutateAsyncSpy).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.getByText('Submit Request')).toBeTruthy());

      const first = mutateAsyncSpy.mock.calls[0][0].intent_id;
      const second = mutateAsyncSpy.mock.calls[1][0].intent_id;
      expect(first).toMatch(/^[0-9a-f-]{36}$/);
      expect(second).toBe(first);

      // the second call succeeded, so the held intent was cleared
      await fillAndSubmit(3);
      const third = mutateAsyncSpy.mock.calls[2][0].intent_id;
      expect(third).toMatch(/^[0-9a-f-]{36}$/);
      expect(third).not.toBe(first);
    });
  });
});
