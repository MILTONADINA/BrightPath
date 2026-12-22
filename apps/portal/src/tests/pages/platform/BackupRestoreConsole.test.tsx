import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { BackupExport } from '@/lib/api/backup';
import type { BackupRecord } from '@/pages/platform/BackupRestoreConsole.parts';

type ToastArg = { title: string; description?: string; variant?: string };
type SaveArgs = { key: string; value: BackupRecord[] };
type SaveOptions = { onSuccess?: () => void };

const state = vi.hoisted(() => ({
  backups: undefined as BackupRecord[] | undefined,
  isLoading: false,
  error: null as Error | null,
  settingsKeys: [] as string[],
  mutate: vi.fn<(args: SaveArgs, options?: SaveOptions) => void>(),
  toast: vi.fn<(arg: ToastArg) => void>(),
  exportBackup: vi.fn<() => Promise<BackupExport>>(),
  restoreBackup: vi.fn<(backup: BackupExport, confirmation: string) => Promise<unknown>>(),
  downloadJSON: vi.fn<(data: unknown, filename: string) => void>(),
}));

vi.mock('@/hooks/usePlatformSettings', () => {
  const mutation = { mutate: state.mutate };
  return {
    usePlatformSettingsValue: (key: string) => {
      state.settingsKeys.push(key);
      return { data: state.backups, isLoading: state.isLoading, error: state.error };
    },
    useSavePlatformSettingsValue: () => mutation,
  };
});

vi.mock('@/lib/api/backup', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/backup')>('@/lib/api/backup');
  return { ...actual, exportBackup: state.exportBackup, restoreBackup: state.restoreBackup };
});

vi.mock('@/lib/exports/portal-export', () => ({ downloadJSON: state.downloadJSON }));

vi.mock('@/hooks/useToast', () => {
  const api = { toast: state.toast };
  return { useToast: () => api };
});

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import BackupRestoreConsole from '@/pages/platform/BackupRestoreConsole';

const existing: BackupRecord = {
  id: 'backup-1',
  created_at: '2026-03-04T10:15:00.000Z',
  size_mb: 12.5,
  type: 'manual',
  status: 'completed',
  retention_days: 30,
  storage_location: 'downloaded',
  total_records: 4321,
};

const exported: BackupExport = {
  exportedAt: '2026-12-01T08:00:00.000Z',
  tenantId: 't1',
  tables: { students: [{ id: 's1' }] },
  metadata: { version: '1', tableCount: 1, totalRecords: 77 },
};

const disabledError = { response: { status: 404, data: { code: 'RELEASE.OPERATION.DISABLED' } } };

function selectRestoreFile(content: string) {
  const input = screen.getByLabelText('Select backup file to restore');
  const file = new File([content], 'backup.json', { type: 'application/json' });
  // jsdom's File does not implement Blob#text(); supply the browser behaviour.
  Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });
  fireEvent.change(input, { target: { files: [file] } });
}

beforeEach(() => {
  state.backups = undefined;
  state.isLoading = false;
  state.error = null;
  state.settingsKeys = [];
  state.mutate.mockReset();
  state.toast.mockReset();
  state.exportBackup.mockReset();
  state.restoreBackup.mockReset();
  state.downloadJSON.mockReset();
});

describe('BackupRestoreConsole', () => {
  it('reads backup history from the backup_history platform setting', () => {
    render(<BackupRestoreConsole />);
    expect(state.settingsKeys).toContain('backup_history');
    expect(state.settingsKeys.every((key) => key === 'backup_history')).toBe(true);
  });

  it('shows only a progress indicator while history loads', () => {
    state.isLoading = true;
    render(<BackupRestoreConsole />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Backup & Restore' })).toBeNull();
    expect(screen.queryByText('No backups yet')).toBeNull();
  });

  it('shows the load-failure state instead of an empty history when the read fails', () => {
    state.error = new Error('settings read failed');
    render(<BackupRestoreConsole />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.getByText('Please try again or contact support.')).toBeInTheDocument();
    expect(screen.queryByText('No backups yet')).toBeNull();
    expect(screen.queryByRole('button', { name: /create backup/i })).toBeNull();
  });

  it('shows the honest empty state and zero stats when no backup was ever taken', () => {
    render(<BackupRestoreConsole />);
    expect(screen.getByRole('heading', { name: 'Backup & Restore' })).toBeInTheDocument();
    expect(screen.getByText('No backups yet')).toBeInTheDocument();
    expect(screen.getByText('Never')).toBeInTheDocument();
    expect(screen.getByText('No backups')).toBeInTheDocument();
    expect(screen.getByText('0.0 GB')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lists each recorded backup with its records, size, type and status', () => {
    state.backups = [existing];
    render(<BackupRestoreConsole />);
    const table = screen.getByRole('table');
    expect(within(table).getByText('Mar 4, 2026')).toBeInTheDocument();
    expect(within(table).getByText((4321).toLocaleString())).toBeInTheDocument();
    expect(within(table).getByText('12.5 MB')).toBeInTheDocument();
    expect(within(table).getByText('manual')).toBeInTheDocument();
    expect(within(table).getByText('completed')).toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.queryByText('No backups yet')).toBeNull();
  });

  it('exports, downloads and prepends a history record when Create Backup succeeds', async () => {
    state.backups = [existing];
    state.exportBackup.mockResolvedValue(exported);
    render(<BackupRestoreConsole />);
    fireEvent.click(screen.getByRole('button', { name: /create backup/i }));

    await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
    expect(state.exportBackup).toHaveBeenCalledTimes(1);
    expect(state.downloadJSON).toHaveBeenCalledWith(exported, 'brightpath-backup-2026-12-01T08:00:00.000Z.json');
    const [args, options] = state.mutate.mock.calls[0];
    expect(args.key).toBe('backup_history');
    expect(args.value).toHaveLength(2);
    expect(args.value[0]).toMatchObject({
      created_at: exported.exportedAt,
      type: 'manual',
      status: 'completed',
      storage_location: 'downloaded',
      total_records: 77,
      size_mb: 1,
    });
    expect(args.value[1]).toBe(existing);
    expect(state.toast).not.toHaveBeenCalled();
    options?.onSuccess?.();
    expect(state.toast).toHaveBeenCalledWith({ title: 'Backup exported and downloaded' });
  });

  it('the per-row export action runs the same real export', async () => {
    state.backups = [existing];
    state.exportBackup.mockResolvedValue(exported);
    render(<BackupRestoreConsole />);
    fireEvent.click(screen.getByRole('button', { name: 'Export snapshot' }));
    await waitFor(() => expect(state.exportBackup).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(state.mutate).toHaveBeenCalledTimes(1));
  });

  it('reports the release-disabled refusal and records nothing when export is not admitted', async () => {
    state.exportBackup.mockRejectedValue(disabledError);
    render(<BackupRestoreConsole />);
    fireEvent.click(screen.getByRole('button', { name: /create backup/i }));
    await waitFor(() =>
      expect(state.toast).toHaveBeenCalledWith({ title: 'Backup and restore are not available in this release.' }),
    );
    expect(state.downloadJSON).not.toHaveBeenCalled();
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it('reports a destructive failure and records nothing when export fails', async () => {
    state.exportBackup.mockRejectedValue(new Error('500'));
    render(<BackupRestoreConsole />);
    fireEvent.click(screen.getByRole('button', { name: /create backup/i }));
    await waitFor(() => expect(state.toast).toHaveBeenCalledWith({ title: 'Backup failed', variant: 'destructive' }));
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it('restores a valid exported file with the exact confirmation literal', async () => {
    state.restoreBackup.mockResolvedValue({ restored: { students: 1 } });
    render(<BackupRestoreConsole />);
    selectRestoreFile(JSON.stringify(exported));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Confirmation phrase' }), {
      target: { value: 'RESTORE_TENANT_DATA' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Restore data' }));
    await waitFor(() =>
      expect(state.toast).toHaveBeenCalledWith({
        title: 'Restore complete',
        description: 'Restored 77 records from backup.',
      }),
    );
    expect(state.restoreBackup).toHaveBeenCalledTimes(1);
    expect(state.restoreBackup).toHaveBeenCalledWith(exported, 'RESTORE_TENANT_DATA');
  });

  it('rejects a file without tables/metadata and never calls restore', async () => {
    render(<BackupRestoreConsole />);
    selectRestoreFile(JSON.stringify({ hello: 'world' }));
    await waitFor(() =>
      expect(state.toast).toHaveBeenCalledWith({
        title: 'Restore failed',
        description: 'Could not restore from the selected file.',
        variant: 'destructive',
      }),
    );
    expect(state.restoreBackup).not.toHaveBeenCalled();
  });

  it('reports the release-disabled refusal when restore is not admitted', async () => {
    state.restoreBackup.mockRejectedValue(disabledError);
    render(<BackupRestoreConsole />);
    selectRestoreFile(JSON.stringify(exported));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Confirmation phrase' }), {
      target: { value: 'RESTORE_TENANT_DATA' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Restore data' }));
    await waitFor(() =>
      expect(state.toast).toHaveBeenCalledWith({ title: 'Backup and restore are not available in this release.' }),
    );
    expect(state.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Restore complete' }));
  });
});
