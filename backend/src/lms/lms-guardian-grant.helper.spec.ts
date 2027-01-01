/**
 * FR-003 (feature 66): revocation denies new access and a valid exact grant
 * permits only its authorized projection. A grant the governed ceremony manages
 * is read through the latest decision of its chain, never through the stored row
 * alone.
 */
import { PrismaService } from '../prisma/prisma.service';
import { canonical } from './access-grants/access-governance';
import { guardianChain } from './access-grants/guardian-context';
import { LMS_GUARDIAN_PURPOSE } from './lms-content.helper';
import { guardianGrantedProjections } from './lms-guardian-grant.helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-1';
const GUARDIAN = 'guardian-1';

const target = {
  materialId: 'material-1',
  studentId: 'student-1',
  guardianUserId: GUARDIAN,
  purpose: LMS_GUARDIAN_PURPOSE,
  projection: 'content' as 'summary' | 'content',
  publicationVersion: 3,
  releaseProfileVersion: 'profile-1',
};
const grant = {
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  material_id: 'material-1',
  student_id: 'student-1',
  guardian_user_id: GUARDIAN,
  purpose: LMS_GUARDIAN_PURPOSE,
  projection: 'content',
  revoked_at: null,
};

function decision(patch: Record<string, unknown> = {}, over = {}) {
  return {
    organization_id: SCHOOL,
    chain_id: guardianChain(target),
    version_no: 1,
    state: 'approved',
    record_ref: grant.id,
    effective_from: new Date('2020-01-01T00:00:00Z'),
    effective_until: new Date('2099-01-01T00:00:00Z'),
    request: canonical({ input: { target: { ...target, ...over } } }),
    ...patch,
  };
}

function world(decisions: ReturnType<typeof decision>[], row = grant) {
  const findDecisions = jest.fn().mockResolvedValue(decisions);
  const prisma = Object.assign(new PrismaService(), {
    lms_capability_profile: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { organization_id: SCHOOL, release_profile_version: 'profile-1' },
        ]),
    },
    student_guardians: {
      findMany: jest.fn().mockResolvedValue([{ student_id: 'student-1' }]),
    },
    lms_material_guardian_grants: {
      findMany: jest.fn().mockResolvedValue([row]),
    },
    lms_guardian_grant_decisions: { findMany: findDecisions },
    course_materials: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'material-1',
          organization_id: SCHOOL,
          class_id: 'class-1',
          course_id: null,
          publication_version_no: 3,
        },
      ]),
    },
    students: {
      findMany: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
    },
    student_enrollments: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ class_sections: { class_id: 'class-1' } }]),
    },
    student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
  });
  const read = async () => [
    ...(await guardianGrantedProjections(prisma, TENANT, GUARDIAN)),
  ];
  return { findDecisions, read };
}

describe('guardian read of a governed grant', () => {
  it('serves the projection of an approved decision in effect', async () => {
    await expect(world([decision()]).read()).resolves.toEqual([
      ['material-1', 'content'],
    ]);
  });

  it('serves nothing once the latest decision revokes the grant', async () => {
    const revoked = decision({
      state: 'revoked',
      record_ref: null,
      version_no: 2,
    });
    await expect(world([revoked]).read()).resolves.toEqual([]);
  });

  it('takes a narrowed projection from the latest decision, not the stored row', async () => {
    const narrowed = decision({ version_no: 2 }, { projection: 'summary' });
    await expect(world([narrowed]).read()).resolves.toEqual([
      ['material-1', 'summary'],
    ]);
  });

  it('never widens a stored summary grant to content (FR-003)', async () => {
    const summary = { ...grant, projection: 'summary' };
    await expect(world([decision()], summary).read()).resolves.toEqual([
      ['material-1', 'summary'],
    ]);
  });

  it.each([
    ['not yet in effect', { effective_from: new Date('2098-01-01') }, {}],
    ['expired', { effective_until: new Date('2021-01-01') }, {}],
    ['about another grant row', { record_ref: 'grant-0' }, {}],
    ['about an earlier publication', {}, { publicationVersion: 2 }],
    ['about another release profile', {}, { releaseProfileVersion: 'old' }],
  ])('serves nothing when the latest decision is %s', async (_, row, over) => {
    await expect(world([decision(row, over)]).read()).resolves.toEqual([]);
  });

  it('asks for the latest decision of each chain within the tenant and school', async () => {
    const w = world([decision()]);
    await w.read();
    expect(w.findDecisions.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
        chain_id: { in: [guardianChain(target)] },
      },
      orderBy: { version_no: 'desc' },
      distinct: ['organization_id', 'chain_id'],
    });
  });

  it("does not read one school's decision as another's", async () => {
    const elsewhere = decision({
      organization_id: 'school-2',
      state: 'revoked',
    });
    await expect(world([elsewhere]).read()).resolves.toEqual([
      ['material-1', 'content'],
    ]);
  });

  it('leaves a grant no decision manages as it was (owner decision pending)', async () => {
    await expect(world([]).read()).resolves.toEqual([
      ['material-1', 'content'],
    ]);
  });
});
