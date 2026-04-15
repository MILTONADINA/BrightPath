import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
import { toast as sonnerToast } from 'sonner';

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...p}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, onChange, value, type, placeholder, ...p }: any) => (
    <input
      data-testid="email-input"
      id={id}
      type={type}
      placeholder={placeholder}
      onChange={onChange}
      value={value}
      {...p}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...p }: any) => <label htmlFor={htmlFor} {...p}>{children}</label>,
}));

import { ReportCardEmailDialog } from '@/components/parent/ReportCardEmailDialog';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const makeMutate = (overrides = {}) => ({
  mutateAsync: vi.fn().mockResolvedValue({}),
  isPending: false,
  ...overrides,
});

describe('ReportCardEmailDialog', () => {
  it('renders nothing when open=false', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={false}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Email Report Card title', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByText('Email Report Card')).toBeTruthy();
  });

  it('shows Send the report card description', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByText(/Send the report card/i)).toBeTruthy();
  });

  it('shows Email Address label', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByText('Email Address')).toBeTruthy();
  });

  it('shows email input', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByTestId('email-input')).toBeTruthy();
  });

  it('shows PDF attachment note', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByText(/PDF attachment/i)).toBeTruthy();
  });

  it('shows Cancel button', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Send Email button', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    expect(screen.getByText('Send Email')).toBeTruthy();
  });

  it('calls onOpenChange(false) on Cancel', () => {
    const onOpenChange = vi.fn();
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={onOpenChange}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Send Email button disabled when email is empty', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    const btn = screen.getAllByTestId('button').find(b => b.textContent === 'Send Email') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('shows error toast when no childId selected', async () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId={undefined}
        selectedTermId="term1"
        sendReportCardEmail={makeMutate()}
      />
    ));
    const input = screen.getByTestId('email-input');
    fireEvent.change(input, { target: { value: 'test@example.com' } });
    const btn = screen.getAllByTestId('button').find(b => b.textContent === 'Send Email')!;
    // Enable by re-checking — the button is disabled when email is empty, but here email was typed
    // The dialog checks selectedChildId; toast.error is called when no childId
    // We need to trigger submit by calling click but button won't be disabled now
    fireEvent.click(btn);
    await waitFor(() => expect(sonnerToast.error).toHaveBeenCalledWith('Please select a child and term'));
  });

  it('shows Sending... when isPending', () => {
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={vi.fn()}
        selectedChildId="child1"
        selectedTermId="term1"
        sendReportCardEmail={makeMutate({ isPending: true })}
      />
    ));
    expect(screen.getByText('Sending...')).toBeTruthy();
  });

  it('calls mutateAsync with correct params on send', async () => {
    const mutateAsync = vi.fn().mockResolvedValue({});
    const onOpenChange = vi.fn();
    render(wrap(
      <ReportCardEmailDialog
        open={true}
        onOpenChange={onOpenChange}
        selectedChildId="child1"
        selectedTermId="term1"
        studentName="John Doe"
        sendReportCardEmail={{ mutateAsync, isPending: false }}
      />
    ));
    const input = screen.getByTestId('email-input');
    fireEvent.change(input, { target: { value: 'parent@example.com' } });
    const btn = screen.getAllByTestId('button').find(b => b.textContent === 'Send Email')!;
    fireEvent.click(btn);
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        studentId: 'child1',
        termId: 'term1',
        recipientEmail: 'parent@example.com',
        recipientName: 'John Doe',
      })
    );
  });
});
