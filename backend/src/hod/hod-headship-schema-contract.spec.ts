import { PENDING_MIGRATION } from '../common/pending-schema.helper';
import { findAuthorizedDepartmentIds } from './hod-headship';

function prismaWithDelegationFailure(error: unknown) {
  return {
    staff: { findFirst: jest.fn().mockResolvedValue(null) },
    departments: { findMany: jest.fn() },
    department_delegations: {
      findMany: jest.fn().mockRejectedValue(error),
    },
  };
}

describe('HOD delegated-headship applied-schema contract', () => {
  it('reports a missing permission_key column as an actionable 503', async () => {
    const db = prismaWithDelegationFailure({
      code: 'P2022',
      message:
        'The column `department_delegations.permission_key` does not exist',
    });

    await expect(
      findAuthorizedDepartmentIds(
        db as never,
        'tenant-A',
        'teacher-A',
        'verify_grades',
        [{ role: 'teacher', organization_id: null }],
      ),
    ).rejects.toMatchObject({
      status: 503,
      feature: 'Department permission delegation',
      migration: PENDING_MIGRATION.HOD_AUTHORITY_AND_SCOPING,
    });
  });

  it('does not relabel unrelated database failures as schema gaps', async () => {
    const databaseFailure = new Error('connection reset');
    const db = prismaWithDelegationFailure(databaseFailure);

    await expect(
      findAuthorizedDepartmentIds(
        db as never,
        'tenant-A',
        'teacher-A',
        'verify_grades',
        [{ role: 'teacher', organization_id: null }],
      ),
    ).rejects.toBe(databaseFailure);
  });
});
