import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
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
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows dialog title', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByText('Verify Your Identity')).toBeTruthy();
  });

  it('shows description text', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByText(/requires verification/i)).toBeTruthy();
  });

  it('shows entityType when provided', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} entityType="staff_records" />
    );
    expect(getByText(/staff records/i)).toBeTruthy();
  });

  it('renders password input', () => {
    const { getByTestId } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByTestId('input')).toBeTruthy();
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
    const { getByTestId, getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={onOpenChange} onReauth={onReauth} />
    );
    fireEvent.change(getByTestId('input'), { target: { value: 'mypassword' } });
    fireEvent.click(getByText('Verify'));
    await waitFor(() => {
      expect(onReauth).toHaveBeenCalledWith('mypassword');
    });
  });

  it('shows error alert when reauth fails', async () => {
    const onReauth = vi.fn().mockResolvedValue({ success: false, error: 'Wrong password' });
    const { getByTestId, getByText, findByTestId } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={onReauth} />
    );
    fireEvent.change(getByTestId('input'), { target: { value: 'wrongpassword' } });
    fireEvent.click(getByText('Verify'));
    const alert = await findByTestId('alert');
    expect(alert).toBeTruthy();
  });

  it('shows session verification note', () => {
    const { getByText } = wrap(
      <ReauthDialog open={true} onOpenChange={vi.fn()} onReauth={vi.fn()} />
    );
    expect(getByText(/15 minutes/i)).toBeTruthy();
  });
});
