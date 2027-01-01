import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { guardianGrantedProjections } from '../lms-guardian-grant.helper';
import { LmsMaterialContentService } from '../lms-material-content.service';
import { materialAccessWhereForCaller } from '../lms-material-access.helper';

const grant = {
  id: 'grant-1',
  organization_id: 'school-1',
  student_id: 'learner-1',
  guardian_user_id: 'guardian-1',
  material_id: 'material-1',
  purpose: 'learning_content',
  projection: 'content',
  revoked_at: null,
};
const decision = {
  id: grant.id,
  projection: 'summary',
  state: 'approved',
  publication_version: 1,
  in_window: true,
  verified: true,
  held: false,
};
const rows = (row: object) => ({
  findMany: jest.fn().mockResolvedValue([row]),
});
function world() {
  const query = jest.fn().mockResolvedValue([decision]);
  const prisma = asPrisma({
    $transaction: (fn: (tx: object) => Promise<unknown>): Promise<unknown> =>
      fn(prisma),
    $queryRaw: query,
    lms_capability_profile: rows({ organization_id: grant.organization_id }),
    student_guardians: rows({ student_id: grant.student_id }),
    lms_material_guardian_grants: rows(grant),
    course_materials: {
      ...rows({
        id: grant.material_id,
        organization_id: grant.organization_id,
        class_id: 'class-1',
        course_id: null,
      }),
      findFirst: jest.fn().mockResolvedValue({ id: grant.material_id }),
    },
    student_enrollments: rows({ class_sections: { class_id: 'class-1' } }),
    student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
  });
  return {
    prisma,
    query,
    read: () =>
      guardianGrantedProjections(prisma, 'tenant-1', grant.guardian_user_id),
  };
}

describe('J145 FR-003 guardian material decision', () => {
  it('keeps summary decisions out of lists that serialize source URLs', async () => {
    const { prisma } = world();
    await expect(
      materialAccessWhereForCaller(prisma, grant.guardian_user_id, 'tenant-1', [
        'parent',
      ]),
    ).resolves.toEqual([]);
  });
  it('never defaults to content if a hold intervenes before projection', async () => {
    const { prisma, query } = world();
    query.mockResolvedValueOnce([decision]).mockResolvedValue([]);
    await expect(
      new LmsMaterialContentService(prisma).read({
        tenantId: 'tenant-1',
        userId: grant.guardian_user_id,
        roles: ['parent'],
        materialId: grant.material_id,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
  it.each([
    { held: true },
    { verified: false },
    { in_window: false },
    { state: 'revoked' },
    { id: 'another-grant' },
  ])('denies the next read after %j', async (change) => {
    const { query, read } = world();
    expect([...(await read())]).toEqual([['material-1', 'summary']]);
    query.mockResolvedValue([{ ...decision, ...change }]);
    expect((await read()).size).toBe(0);
  });
  it('refuses a grant without a matching decision', async () => {
    const { query, read } = world();
    query.mockResolvedValue([]);
    expect((await read()).size).toBe(0);
  });
});
