import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input data-testid="input" {...p} /> }));
vi.mock('@/components/ui/checkbox', () => ({ Checkbox: (p: any) => <input type="checkbox" data-testid="checkbox" {...p} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div data-testid="alert-dialog">{children}</div> : null,
  AlertDialogAction: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogCancel: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
}));

import { CreateAPIKeyDialog, RevokeAPIKeyDialog } from '@/pages/admin/APIKeyDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = { name: '', permissions: [], rate_limit: 1000 };

describe('CreateAPIKeyDialog', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <CreateAPIKeyDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        togglePermission={vi.fn()}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('API-key issuance unavailable')).toBeTruthy();
    expect(screen.queryByText('Create Key')).toBeNull();
  });

  it('does not render when open=false', () => {
    wrap(
      <CreateAPIKeyDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        togglePermission={vi.fn()}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('offers only a close action and never submits issuance', () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();
    wrap(
      <CreateAPIKeyDialog
        open={true}
        onOpenChange={onOpenChange}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={onSubmit}
        togglePermission={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText('Close'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('RevokeAPIKeyDialog', () => {
  it('renders alert dialog when revokeKeyId is set', () => {
    wrap(
      <RevokeAPIKeyDialog
        revokeKeyId="key-1"
        onClose={vi.fn()}
        onRevoke={vi.fn()}
      />
    );
    expect(screen.getByTestId('alert-dialog')).toBeTruthy();
    expect(screen.getByText('Revoke stored API-key record?')).toBeTruthy();
  });

  it('does not render when revokeKeyId is null', () => {
    wrap(
      <RevokeAPIKeyDialog
        revokeKeyId={null}
        onClose={vi.fn()}
        onRevoke={vi.fn()}
      />
    );
    expect(screen.queryByTestId('alert-dialog')).toBeNull();
  });

  it('calls onRevoke when Revoke is clicked', () => {
    const onRevoke = vi.fn();
    wrap(
      <RevokeAPIKeyDialog
        revokeKeyId="key-1"
        onClose={vi.fn()}
        onRevoke={onRevoke}
      />
    );
    fireEvent.click(screen.getByText('Revoke'));
    expect(onRevoke).toHaveBeenCalled();
  });
});
