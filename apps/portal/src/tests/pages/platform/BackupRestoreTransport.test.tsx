import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import BackupRestoreConsole from '@/pages/platform/BackupRestoreConsole';

const state = vi.hoisted(() => ({ post: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post: state.post } }));
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({ data: [], isLoading: false, error: null }),
  useSavePlatformSettingsValue: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: state.toast }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/lib/exports/portal-export', () => ({ downloadJSON: vi.fn() }));
const backup = { exportedAt: '2026-12-21', tenantId: 'tenant-1', tables: { students: [] },
  metadata: { version: '1', tableCount: 1, totalRecords: 0 } };
async function confirm() {
  const file = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => JSON.stringify(backup) });
  fireEvent.change(screen.getByLabelText('Select backup file to restore'), { target: { files: [file] } });
  const input = await screen.findByRole('textbox', { name: 'Confirmation phrase' });
  expect(state.post).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'RESTORE_TENANT_DATA' } });
  fireEvent.click(screen.getByRole('button', { name: 'Restore data' }));
}
beforeEach(() => { state.post.mockReset(); state.toast.mockReset(); });
it('hands the exact operator-confirmed backup to the backend transport and locks while pending', async () => {
  let resolve: (value: { data: unknown }) => void = () => {};
  state.post.mockReturnValue(new Promise<{ data: unknown }>((done) => { resolve = done; }));
  render(<BackupRestoreConsole />);
  await confirm();
  await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
  expect(state.post).toHaveBeenCalledWith('/backup/restore', { ...backup, confirmation: 'RESTORE_TENANT_DATA' }, {
    headers: { 'Idempotency-Key': expect.any(String) },
  });
  expect(screen.getByRole('button', { name: 'Restore data' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Restore data' }));
  expect(state.post).toHaveBeenCalledTimes(1);
  resolve({ data: { restored: {} } });
  await waitFor(() => expect(state.toast).toHaveBeenCalledWith({ title: 'Restore complete', description: 'Restored 0 records from backup.' }));
});
it('reports the actual release-disabled response only after operator confirmation', async () => {
  state.post.mockRejectedValue({ response: { status: 404, data: { code: 'RELEASE.OPERATION.DISABLED' } } });
  render(<BackupRestoreConsole />);
  await confirm();
  await waitFor(() => expect(state.toast).toHaveBeenCalledWith({ title: 'Backup and restore are not available in this release.' }));
  expect(state.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Restore complete' }));
});
