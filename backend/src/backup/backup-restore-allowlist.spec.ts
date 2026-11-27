import {
  RESTORE_COLUMN_ALLOWLIST,
  buildRestoreRow,
} from './backup-restore-allowlist';

describe('buildRestoreRow', () => {
  it('copies only allowlisted columns and forces tenant_id', () => {
    const row = buildRestoreRow(
      'departments',
      {
        id: 'd-1',
        name: 'Science',
        tenant_id: 'attacker',
        role: 'admin',
        unknown_col: 'x',
      },
      'tenant-1',
    );
    expect(row.id).toBe('d-1');
    expect(row.name).toBe('Science');
    expect(row.tenant_id).toBe('tenant-1');
    expect(row).not.toHaveProperty('role');
    expect(row).not.toHaveProperty('unknown_col');
  });

  it('omits allowlisted columns that are absent from the raw row', () => {
    const row = buildRestoreRow('subjects', { name: 'Math' }, 'tenant-1');
    expect(row).not.toHaveProperty('id');
    expect(row).not.toHaveProperty('code');
    expect(row.name).toBe('Math');
    expect(row.tenant_id).toBe('tenant-1');
  });

  it('returns only the forced tenant_id for an unknown table (empty allowlist)', () => {
    const row = buildRestoreRow(
      'unknown_table',
      { id: 'x', anything: 'y' },
      'tenant-1',
    );
    expect(row).toEqual({ tenant_id: 'tenant-1' });
  });

  it('forced tenant_id wins even though tenant_id is never on an allowlist', () => {
    expect(Object.keys(RESTORE_COLUMN_ALLOWLIST)).toEqual(
      expect.arrayContaining(['departments', 'subjects']),
    );
    expect(Object.values(RESTORE_COLUMN_ALLOWLIST).length).toBeGreaterThan(0);
    for (const cols of Object.values(RESTORE_COLUMN_ALLOWLIST)) {
      expect(cols).not.toContain('tenant_id');
    }
  });
});
