import { BadRequestException } from '@nestjs/common';
import { applyAuthoredVersion } from './sync-conflict-apply.helper';

const conflict = {
  tenant_id: 'tenant-1',
  record_id: 'rec-1',
  authored_version: { payload: { status: 'published' } },
};

describe('conflict apply authored version', () => {
  it('deletes through the current authority when the operation is a delete', async () => {
    const deps = {
      deleteAuthz: { assertCanDelete: jest.fn() },
      helper: { softDeleteSafe: jest.fn() },
      upsertService: {},
    };
    await applyAuthoredVersion(
      deps as never,
      {} as never,
      conflict as never,
      { table: 'notes', action: 'delete' } as never,
      'user-1',
      ['teacher'],
    );
    expect(deps.deleteAuthz.assertCanDelete).toHaveBeenCalledWith(
      'notes',
      'rec-1',
      'tenant-1',
      'user-1',
      ['teacher'],
    );
    expect(deps.helper.softDeleteSafe).toHaveBeenCalledWith(
      'notes',
      'rec-1',
      'tenant-1',
      'user-1',
      {},
    );
  });

  it('refuses a grade resolution that would publish', async () => {
    await expect(
      applyAuthoredVersion(
        {} as never,
        {} as never,
        conflict as never,
        { table: 'grades', action: 'upsert' } as never,
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
