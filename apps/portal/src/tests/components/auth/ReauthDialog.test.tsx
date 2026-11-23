import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} type={type} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, id, type, disabled, placeholder, ...props }: any) => (
    <input
      data-testid="input"
      id={id}
      type={type}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

import { ReauthDialog } from '@/components/auth/ReauthDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReauthDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <ReauthDialog open={false} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(screen.getByRole('dialog', { name: 'Confirm it is you' })).toBeInTheDocument();
  });

  it('shows dialog title', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByText('Confirm it is you')).toBeInTheDocument();
  });

  it('shows description text', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByText('This action needs a fresh confirmation. Enter your password, then try the action again.')).toBeInTheDocument();
  });

  it('shows entityType when provided', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} entityType="staff_records" />
    );
    expect(getByText(/staff records/i)).toBeTruthy();
  });

  it('renders password input', () => {
    wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(screen.getByLabelText(/Password/)).toHaveAttribute('type', 'password');
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={onOpenChange} onReauth={vi.fn()} />
    );
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls onReauth with password on submit', async () => {
    const onReauth = vi.fn().mockResolvedValue({ success: true });
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={onOpenChange} onReauth={onReauth} />
    );
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'mypassword' } });
    fireEvent.click(getByText('Confirm'));
    await waitFor(() => {
      expect(onReauth).toHaveBeenCalledWith('mypassword');
    });
  });

  it('shows error alert when reauth fails', async () => {
    const onReauth = vi.fn().mockResolvedValue({ success: false, error: 'Wrong password' });
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={onReauth} />
    );
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'wrongpassword' } });
    fireEvent.click(getByText('Confirm'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Wrong password');
  });

  it('instructs an explicit retry rather than promising a local freshness window', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByText(/then try the action again\./)).toBeInTheDocument();
  });
});
