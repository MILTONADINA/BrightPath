import { admitAcademicOperation } from './academic-publication-actor.helper';
import { assertLiveAssignment } from './grade-target.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import {
  loadEffectiveTeachingAssignments,
  resolveTeachingTarget,
} from '../teacher/teacher-effective-assignment.helper';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { DomainException } from '../common/errors';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  ...jest.requireActual('../teacher/teacher-effective-assignment.helper'),
  loadEffectiveTeachingAssignments: jest.fn(),
  resolveTeachingTarget: jest.fn(),
}));

function db() {
  const store = grantStoreFake();
  const userRoles = {
    findMany: jest.fn(async () => [
      { role: 'admin', organization_id: SCHOOL_A },
    ]),
  };
  Object.assign(store, { user_roles: userRoles });
  return { store, userRoles };
}

const req = (sub: string) =>
  ({
    user: { sub, tenant_id: TENANT_A },
    authorizedRoles: ['admin', 'principal'],
  }) as never;

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException)
      return (e.getResponse() as { code: string }).code;
    return (e as Error).constructor.name;
  }
  return 'NO_ERROR';
}

describe('BP-GRANT-REBIND-003 grade capability decisions come from the role-grant store', () => {
  it('a teacher grant admits draft and submit at its school; labels are never read', async () => {
    const { store, userRoles } = db();
    seedGrant(store, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
    });
    const actor = await admitAcademicOperation(
      store as never,
      req(STAFF),
      OPS.GRADE_DRAFT_SAVE,
    );
    expect(actor).toMatchObject({
      actorId: STAFF,
      tenantId: TENANT_A,
      organizationId: SCHOOL_A,
      roles: ['teacher'],
    });
    await expect(
      admitAcademicOperation(store as never, req(STAFF), OPS.GRADE_SUBMIT),
    ).resolves.toBeTruthy();
    expect(userRoles.findMany).not.toHaveBeenCalled();
  });

  it('a teacher grant never approves, publishes, corrects or withdraws; admin labels do not help', async () => {
    const { store } = db();
    seedGrant(store, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
    });
    for (const op of [
      OPS.GRADE_DECIDE,
      OPS.GRADE_PUBLISH,
      OPS.GRADE_CORRECT,
      OPS.GRADE_WITHDRAW,
    ]) {
      expect(
        await codeOf(admitAcademicOperation(store as never, req(STAFF), op)),
      ).toBe('ACADEMIC.CAPABILITY.NOT_GRANTED');
    }
  });

  it('a school-administrator grant approves and publishes but never drafts', async () => {
    const { store } = db();
    seedGrant(store, {
      principal_id: ADMIN,
      role: 'school_administrator',
      granted_by: STAFF,
    });
    store.profiles.rows.find((p) => p.id === ADMIN)!.organization_id = SCHOOL_A;
    await expect(
      admitAcademicOperation(store as never, req(ADMIN), OPS.GRADE_DECIDE),
    ).resolves.toMatchObject({
      roles: ['school_administrator'],
    });
    await expect(
      admitAcademicOperation(store as never, req(ADMIN), OPS.GRADE_PUBLISH),
    ).resolves.toBeTruthy();
    expect(
      await codeOf(
        admitAcademicOperation(
          store as never,
          req(ADMIN),
          OPS.GRADE_DRAFT_SAVE,
        ),
      ),
    ).toBe('ACADEMIC.CAPABILITY.NOT_GRANTED');
  });

  it('a revoked grant and operations outside list A are refused', async () => {
    const { store } = db();
    const row = seedGrant(store, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
    });
    store.access_grant_revocations.rows.push({
      tenant_id: TENANT_A,
      grant_id: row.id,
    });
    expect(
      await codeOf(
        admitAcademicOperation(
          store as never,
          req(STAFF),
          OPS.GRADE_DRAFT_SAVE,
        ),
      ),
    ).toBe('ACADEMIC.CAPABILITY.NOT_GRANTED');
    seedGrant(store, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
    });
    expect(
      await codeOf(
        admitAcademicOperation(store as never, req(STAFF), OPS.GRADE_MODERATE),
      ),
    ).toBe('ACADEMIC.CAPABILITY.NOT_GRANTED');
  });

  it('a profile school outside the granted schools is refused (never replaced by the grant school)', async () => {
    const { store } = db();
    seedGrant(store, {
      principal_id: STAFF,
      role: 'teacher',
      granted_by: ADMIN,
      organization_id: SCHOOL_A2,
    });
    store.profiles.rows.find((p) => p.id === STAFF)!.organization_id = SCHOOL_A;
    expect(
      await codeOf(
        admitAcademicOperation(
          store as never,
          req(STAFF),
          OPS.GRADE_DRAFT_SAVE,
        ),
      ),
    ).toBe('ForbiddenException');
  });
});

describe('BP-GRANT-COHORT-005 a teacher grant enters grades only for an assigned class and subject', () => {
  const actor = {
    actorId: STAFF,
    tenantId: TENANT_A,
    organizationId: SCHOOL_A,
    roles: ['teacher'],
    operation: OPS.GRADE_DRAFT_SAVE,
  } as const;
  const assessment = {
    id: 'a1',
    classReferenceId: 'sec-1',
    subjectId: 'math',
    maxValue: null as never,
  };

  beforeEach(() => {
    (resolveTeachingTarget as jest.Mock).mockResolvedValue({
      classSectionId: 'sec-1',
      parentClassId: 'class-1',
      organizationId: SCHOOL_A,
    });
  });

  it('an assignment for the class and subject is admitted', async () => {
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
      { classSectionId: 'sec-1', parentClassId: 'class-1', subjectId: 'math' },
    ]);
    await expect(
      assertLiveAssignment({} as never, actor, assessment),
    ).resolves.toBeUndefined();
  });

  it('another subject or no assignment is refused with GRADE_ASSIGNMENT_REQUIRED', async () => {
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
      {
        classSectionId: 'sec-1',
        parentClassId: 'class-1',
        subjectId: 'english',
      },
    ]);
    expect(
      await codeOf(assertLiveAssignment({} as never, actor, assessment)),
    ).toMatch(/ASSIGNMENT/);
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([]);
    expect(
      await codeOf(assertLiveAssignment({} as never, actor, assessment)),
    ).toMatch(/ASSIGNMENT/);
  });
});
