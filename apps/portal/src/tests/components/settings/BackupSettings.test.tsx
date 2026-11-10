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

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));

// R10-19: BackupSettings "Export Data" must hit the real /backup/export route
// via exportTenantBackup (the old fetchTableBatchForExport / GET /data/export/batch
// route never existed on the backend).
const exportTenantBackup = vi.fn();
vi.mock('@/lib/api/data-ops', () => ({
  exportTenantBackup: (...a: unknown[]) => exportTenantBackup(...a),
}));

const wire = vi.hoisted(() => ({
  lastBackupAt: null as string | null,
  savedFrequency: null as { frequency?: string } | null,
}));

vi.mock('@/lib/api/settings', () => ({
  upsertSystemSetting: vi.fn(),
  // The READ half. Without it the frequency select was a write-only sink.
  fetchSystemSetting: vi.fn(async () => wire.savedFrequency),
}));

vi.mock('@/lib/api/backup', () => ({
  fetchBackupStatus: vi.fn(async () => ({
    lastBackupAt: wire.lastBackupAt,
    estimatedSize: '1 MB',
    tablesIncluded: [],
    tenantId: 't1',
  })),
}));

vi.mock('@/lib/api/profile', () => ({
  getMyProfile: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { BackupSettings } from '@/components/settings/BackupSettings';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BackupSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // jsdom lacks these; the export handler creates/downloads a Blob URL.
    (URL as any).createObjectURL = vi.fn(() => 'blob:mock');
    (URL as any).revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('renders BackupSettings without crashing', () => {
    const { container } = wrap(<BackupSettings />);
    expect(container).toBeTruthy();
  });

  it('Export Data button calls the real exportTenantBackup (POST /backup/export)', async () => {
    exportTenantBackup.mockResolvedValue({
      exportedAt: '2026-06-13T00:00:00.000Z',
      tenantId: 't1',
      tables: { students: [{ id: 's1' }] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 1, complete: true },
    });

    wrap(<BackupSettings />);
    fireEvent.click(screen.getByText('Export Data'));

    await waitFor(() => expect(exportTenantBackup).toHaveBeenCalledTimes(1));
    expect(exportTenantBackup).toHaveBeenCalledWith();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Data exported successfully'));
    expect(toastError).not.toHaveBeenCalled();
  });

  it('Export Data surfaces an error toast when the export fails', async () => {
    exportTenantBackup.mockRejectedValue(new Error('boom'));

    wrap(<BackupSettings />);
    fireEvent.click(screen.getByText('Export Data'));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Export failed: boom'));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  /**
   * "Last Backup" was the literal string "Never" — on a card whose own Export
   * button writes a backup, beside a /backup/status endpoint that has always
   * returned the real timestamp, and while the sibling platform console read it
   * correctly. An admin who had exported that morning was told it had never
   * happened.
   */
  it('REGRESSION: shows the real last-backup time, not the literal "Never"', async () => {
    wire.lastBackupAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { findByText, queryByText } = wrap(<BackupSettings />);
    expect(await findByText(/hours ago/)).toBeTruthy();
    expect(queryByText('Never')).toBeNull();
  });

  it('still says Never when no backup has ever been taken', async () => {
    wire.lastBackupAt = null;
    const { findByText } = wrap(<BackupSettings />);
    expect(await findByText('Never')).toBeTruthy();
  });

  /**
   * Only the WRITE half of `backup_frequency` existed, so the select always
   * reopened on its hardcoded "weekly" — a tenant that had chosen Daily was
   * shown Weekly on every visit.
   */
  it('REGRESSION: hydrates the frequency select from the stored setting', async () => {
    wire.savedFrequency = { frequency: 'daily' };
    const { container } = wrap(<BackupSettings />);
    await waitFor(() =>
      expect(container.querySelector('[data-value="daily"], [value="daily"]')).toBeTruthy(),
    );
  });
});
