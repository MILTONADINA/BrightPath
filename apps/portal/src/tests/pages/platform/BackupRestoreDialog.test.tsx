import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { format } from 'date-fns';
import type { ComponentProps } from 'react';
import { BackupRestoreDialog } from '@/pages/platform/BackupRestoreDialog';

type Props = ComponentProps<typeof BackupRestoreDialog>;
type Backup = NonNullable<Props['selectedBackup']>;

const backup: Backup = {
  id: 'b-1',
  created_at: '2026-05-06T09:30:00.000Z',
  size_mb: 48.2,
  type: 'automatic',
  status: 'completed',
  retention_days: 30,
  storage_location: 's3://backups/b-1',
};

const onOpenChange = vi.fn<(open: boolean) => void>();
const onRestore = vi.fn<() => void>();

function renderDialog(overrides: Partial<Props> = {}) {
  return render(
    <BackupRestoreDialog open onOpenChange={onOpenChange} selectedBackup={backup} onRestore={onRestore} {...overrides} />,
  );
}

beforeEach(() => {
  onOpenChange.mockReset();
  onRestore.mockReset();
});

describe('BackupRestoreDialog', () => {
  it('renders no dialog while closed', () => {
    renderDialog({ open: false });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Restore from Backup')).toBeNull();
  });

  it('is an accessible dialog titled "Restore from Backup" that warns the restore is irreversible', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Restore from Backup' });
    expect(
      within(dialog).getByText('Are you sure you want to restore from this backup? This will replace current data.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('This operation cannot be undone. Verify that you have a recovery backup before restoring.'),
    ).toBeInTheDocument();
  });

  it('shows the selected backup date, size and type', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(format(new Date(backup.created_at), 'PPpp'))).toBeInTheDocument();
    expect(within(dialog).getByText('48.2 MB')).toBeInTheDocument();
    expect(within(dialog).getByText('automatic')).toBeInTheDocument();
  });

  it('omits backup details when no backup is selected', () => {
    renderDialog({ selectedBackup: null });
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByText('Backup Date:')).toBeNull();
    expect(within(dialog).queryByText('Size:')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Restore data' })).toBeInTheDocument();
  });

  it('calls onRestore exactly once, and does not close itself, when Restore is confirmed', () => {
    renderDialog();
    fireEvent.change(screen.getByRole('textbox', { name: 'Confirmation phrase' }), {
      target: { value: 'RESTORE_TENANT_DATA' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Restore data' }));
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('Cancel closes the dialog without restoring', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onRestore).not.toHaveBeenCalled();
  });
});
