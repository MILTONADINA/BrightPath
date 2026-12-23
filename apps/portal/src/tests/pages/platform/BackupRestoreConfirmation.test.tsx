import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import BackupRestoreConsole from '@/pages/platform/BackupRestoreConsole';

const state = vi.hoisted(() => ({ restore: vi.fn(), toast: vi.fn() }));
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: [], isLoading: false, error: null }),
  useSavePlatformSettingsValue: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/lib/exports/portal-export', () => ({ downloadJSON: vi.fn() }));
vi.mock('@/lib/api/backup', async () => ({
  ...await vi.importActual<typeof import('@/lib/api/backup')>('@/lib/api/backup'),
  restoreBackup: state.restore,
}));
const backup = { exportedAt: '2026-12-21', tenantId: 'tenant-1', tables: { students: [] },
  metadata: { version: '1', tableCount: 1, totalRecords: 0 } };
function selectFile() {
  const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => JSON.stringify(backup) });
  fireEvent.change(screen.getByLabelText('Select backup file to restore'), { target: { files: [file] } });
}
beforeEach(() => { state.restore.mockReset(); state.toast.mockReset(); });
it('does not restore on upload; requires exact operator input and clears it on reopen', async () => {
  state.restore.mockResolvedValue({});
  render(<BackupRestoreConsole />);
  selectFile();
  const input = await screen.findByRole('textbox', { name: 'Confirmation phrase' });
  expect(input).toHaveValue('');
  expect(state.restore).not.toHaveBeenCalled();
  const restore = screen.getByRole('button', { name: 'Restore data' });
  expect(restore).toBeDisabled();
  fireEvent.change(input, { target: { value: 'restore_tenant_data' } });
  expect(restore).toBeDisabled();
  fireEvent.change(input, { target: { value: 'RESTORE_TENANT_DATA' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  selectFile();
  const reopened = await screen.findByRole('textbox', { name: 'Confirmation phrase' });
  expect(reopened).toHaveValue('');
  expect(state.restore).not.toHaveBeenCalled();
  fireEvent.change(reopened, { target: { value: 'RESTORE_TENANT_DATA' } });
  fireEvent.click(screen.getByRole('button', { name: 'Restore data' }));
  await waitFor(() => expect(state.restore).toHaveBeenCalledExactlyOnceWith(backup, 'RESTORE_TENANT_DATA'));
});
