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

import { RevokeAPIKeyDialog } from '@/pages/admin/APIKeyDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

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
