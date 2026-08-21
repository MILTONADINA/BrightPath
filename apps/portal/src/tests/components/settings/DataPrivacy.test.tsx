import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toastMock = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastMock }) }));

const exportTenantBackup = vi.fn();
const requestDataDeletion = vi.fn();
vi.mock('@/lib/api/data-ops', () => ({
  exportTenantBackup: (...a: unknown[]) => exportTenantBackup(...a),
  requestDataDeletion: (...a: unknown[]) => requestDataDeletion(...a),
}));

const upsertSystemSetting = vi.fn();
vi.mock('@/lib/api/settings', () => ({ upsertSystemSetting: (...a: unknown[]) => upsertSystemSetting(...a) }));

const getMyProfile = vi.fn();
vi.mock('@/lib/api/profile', () => ({ getMyProfile: (...a: unknown[]) => getMyProfile(...a) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>,
}));

vi.mock('@/components/ui/switch', () => ({ Switch: (props: any) => <div data-testid="switch" {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children }: any) => <label>{children}</label> }));
vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div>{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children }: any) => <div>{children}</div>,
  AlertDialogTrigger: ({ children }: any) => <div>{children}</div>,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children }: any) => <button>{children}</button>,
  AlertDialogAction: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>,
}));

import { DataPrivacy } from '@/components/settings/DataPrivacy';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DataPrivacy', () => {
  beforeEach(() => {
    toastMock.mockClear();
    exportTenantBackup.mockReset();
    requestDataDeletion.mockReset();
    upsertSystemSetting.mockReset();
    getMyProfile.mockReset().mockResolvedValue({ tenant_id: 't1' });
  });

  it('renders DataPrivacy without crashing', () => {
    const { container } = wrap(<DataPrivacy />);
    expect(container).toBeTruthy();
  });

  it('exports via the backend and only toasts success after it resolves', async () => {
    exportTenantBackup.mockResolvedValue({ ok: true });
    wrap(<DataPrivacy />);
    fireEvent.click(screen.getByText('Export All Data'));
    await waitFor(() => expect(exportTenantBackup).toHaveBeenCalledTimes(1));
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Export Started' }),
    );
  });

  it('shows a destructive toast (not success) when export fails', async () => {
    exportTenantBackup.mockRejectedValue(new Error('boom'));
    wrap(<DataPrivacy />);
    fireEvent.click(screen.getByText('Export All Data'));
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Export failed', variant: 'destructive' }),
      ),
    );
    expect(toastMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Export Started' }),
    );
  });

  it('records a deletion REQUEST and never claims data was permanently removed', async () => {
    requestDataDeletion.mockResolvedValue({ id: 'r1', status: 'pending', requested_at: 'now' });
    wrap(<DataPrivacy />);
    fireEvent.click(screen.getByText('Yes, request deletion'));
    await waitFor(() => expect(requestDataDeletion).toHaveBeenCalledTimes(1));
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Deletion request submitted' }),
    );
    // The fabricated "permanently removed" confirmation must never fire.
    const titles = toastMock.mock.calls.map((c) => c[0]?.description);
    expect(titles.join(' ')).not.toMatch(/permanently removed/i);
  });

  it('does not toast deletion success when the backend rejects', async () => {
    requestDataDeletion.mockRejectedValue(new Error('nope'));
    wrap(<DataPrivacy />);
    fireEvent.click(screen.getByText('Yes, request deletion'));
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Request failed', variant: 'destructive' }),
      ),
    );
    expect(toastMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Deletion request submitted' }),
    );
  });

  it('persists privacy toggle preferences via system settings', async () => {
    upsertSystemSetting.mockResolvedValue(undefined);
    wrap(<DataPrivacy />);
    fireEvent.click(screen.getByText('Save Privacy Settings'));
    await waitFor(() => expect(upsertSystemSetting).toHaveBeenCalledTimes(1));
    expect(upsertSystemSetting).toHaveBeenCalledWith(
      't1',
      'data_privacy_preferences',
      expect.objectContaining({ dataRetention: true }),
    );
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Privacy settings updated' }),
    );
  });
});
