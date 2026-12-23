/**
 * Feature 01 FR-004 (INV-AUTHZ-046): a teacher holding only a grant (no role
 * label) reads one assessment of a class and subject they teach now, and
 * nothing else. The statistics and grades routes stay label-only. Prisma runs
 * as service_role, so the predicates evaluated here are the only isolation.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { AssessmentsGradesService } from './assessments-grades.service';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import {
  OTHER_TEACHER,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  TENANT_A,
  TENANT_B,
  admit,
  seedAssessment,
  seedAssignment,
  seedClass,
  seedLabel,
  seedStaff,
  seedTeacherGrant,
  teacherRequest,
  teacherWorld,
  type RequestOver,
  type TeacherWorld,
} from '../attendance/teacher-grant-read.spec-helper';

async function world(): Promise<TeacherWorld> {
  const w = await teacherWorld();
  const staff = seedStaff(w);
  seedClass(w, { id: 'class-own' });
  seedAssignment(w, 'class-own', 'maths');
  seedAssessment(w, 'own', 'class-own', 'maths');
  seedAssessment(w, 'own-class-other-subject', 'class-own', 'physics');
  seedClass(w, { id: 'class-homeroom-only', homeroom: staff });
  seedAssessment(w, 'homeroom-only', 'class-homeroom-only', 'maths');
  seedClass(w, { id: 'class-other' });
  seedAssignment(w, 'class-other', 'maths', { teacher: OTHER_TEACHER });
  seedAssessment(w, 'other-class', 'class-other', 'maths');
  seedClass(w, { id: 'class-ended' });
  seedAssignment(w, 'class-ended', 'maths', {
    effectiveTo: new Date('2020-01-01T00:00:00Z'),
  });
  seedAssessment(w, 'ended', 'class-ended', 'maths');
  // Assigned there, but outside the grant.
  seedClass(w, { id: 'class-sibling', school: SCHOOL_A2 });
  seedAssignment(w, 'class-sibling', 'maths');
  seedAssessment(w, 'sibling-school', 'class-sibling', 'maths');
  seedClass(w, { id: 'class-foreign', tenant: TENANT_B, school: SCHOOL_B });
  seedAssignment(w, 'class-foreign', 'maths');
  seedAssessment(w, 'other-tenant', 'class-foreign', 'maths');
  return w;
}

type Method = 'findOne' | 'getStatistics' | 'findGrades';

async function admitted(
  w: TeacherWorld,
  method: Method,
  over: RequestOver = {},
) {
  const req = teacherRequest(w, over);
  await admit(AssessmentsReadController, method, req, w.prisma);
  return req;
}

async function read(w: TeacherWorld, id: string, over: RequestOver = {}) {
  const req = await admitted(w, 'findOne', over);
  const controller = new AssessmentsReadController(
    new AssessmentsService(w.prisma, new AssessmentsGradesService(w.prisma)),
  );
  return controller.findOne(id, req);
}

/** The role refusal the route answered before the grant path existed. */
const roleRefusal = (message: unknown) => ({
  response: {
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  },
});

describe('FR-004 one assessment for a grant-only teacher', () => {
  it('FR-004 reads an assessment of a class and subject they teach', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(read(w, 'own')).resolves.toMatchObject({ id: 'own' });
  });

  it.each(['other-class', 'own-class-other-subject', 'homeroom-only', 'ended'])(
    'FR-004 refuses %s: not a class and subject they teach',
    async (id) => {
      const w = await world();
      seedTeacherGrant(w);
      await expect(read(w, id)).rejects.toThrow(
        'You can only read an assessment for a class and subject you teach',
      );
    },
  );

  it.each(['sibling-school', 'other-tenant', 'missing'])(
    'FR-004 answers not found for %s',
    async (id) => {
      const w = await world();
      seedTeacherGrant(w);
      await expect(read(w, id)).rejects.toThrow(NotFoundException);
    },
  );

  it.each([
    ['another tenant assessment filed on their class', TENANT_B, TENANT_A],
    ['an assessment on another tenant class', TENANT_A, TENANT_B],
  ])('FR-004 answers not found for %s', async (_name, own, ofClass) => {
    const w = await world();
    seedTeacherGrant(w);
    seedAssessment(w, 'cross', 'class-own', 'maths');
    const row = w.db.assessments.rows.find((r) => r.id === 'cross')!;
    row.tenant_id = own;
    (row.classes as { tenant_id: string }).tenant_id = ofClass;
    await expect(read(w, 'cross')).rejects.toThrow(NotFoundException);
  });

  it.each([
    ['in the sibling school', SCHOOL_A2],
    ['tenant-wide', null],
  ])(
    'FR-004 a non-admitting label %s does not widen the grant',
    async (_name, school) => {
      const w = await world();
      seedLabel(w, 'librarian', school);
      seedTeacherGrant(w);
      await expect(read(w, 'own')).resolves.toMatchObject({ id: 'own' });
      await expect(read(w, 'sibling-school')).rejects.toThrow(
        NotFoundException,
      );
    },
  );

  it('FR-004 a grant in the sibling school reads only that school', async () => {
    const w = await world();
    seedTeacherGrant(w, { organization_id: SCHOOL_A2 });
    await expect(read(w, 'sibling-school')).resolves.toMatchObject({
      id: 'sibling-school',
    });
    await expect(read(w, 'own')).rejects.toThrow(NotFoundException);
  });

  it('FR-004 a caller with no label and no grant is refused before any read', async () => {
    const w = await world();
    await expect(read(w, 'own')).rejects.toThrow(ForbiddenException);
    expect(w.db.assessments.findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['revoked', { status: 'REVOKED' }],
    ['another tenant', { tenant_id: TENANT_B }],
    ['a non-teacher', { role: 'school_administrator' }],
  ])('FR-004 a grant that is %s admits nothing', async (_name, over) => {
    const w = await world();
    seedTeacherGrant(w, over);
    await expect(read(w, 'own')).rejects.toThrow(ForbiddenException);
  });

  it('FR-004 a grant-only impersonated request is refused and reads no grant', async () => {
    const w = await world();
    seedTeacherGrant(w);
    await expect(read(w, 'own', { impersonated: true })).rejects.toMatchObject(
      roleRefusal('No roles assigned to this user'),
    );
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('FR-004 a labelled teacher under impersonation is decided by the role rows', async () => {
    const w = await world();
    seedLabel(w, 'teacher', SCHOOL_A);
    await expect(read(w, 'own', { impersonated: true })).resolves.toMatchObject(
      { id: 'own' },
    );
  });

  it.each([
    ['no label', null, 'No roles assigned to this user'],
    ['a parent', 'parent', expect.stringContaining('Insufficient')],
    ['a student', 'student', expect.stringContaining('Insufficient')],
    ['a librarian', 'librarian', expect.stringContaining('Insufficient')],
  ])(
    'FR-004 %s without a grant keeps the role refusal and its registered code',
    async (_name, role, message) => {
      const w = await world();
      if (role) seedLabel(w, role, SCHOOL_A);
      await expect(read(w, 'own')).rejects.toMatchObject(roleRefusal(message));
    },
  );

  it('FR-004 refuses an assessment with no subject: no assignment names it', async () => {
    const w = await world();
    seedTeacherGrant(w);
    seedAssessment(w, 'no-subject', 'class-own', 'maths');
    w.db.assessments.rows.find((r) => r.id === 'no-subject')!.subject_id = null;
    await expect(read(w, 'no-subject')).rejects.toThrow(
      'You can only read an assessment for a class and subject you teach',
    );
  });

  it.each(['getStatistics', 'findGrades'] as const)(
    'FR-004 the grant does not admit %s',
    async (method) => {
      const w = await world();
      seedTeacherGrant(w);
      await expect(admitted(w, method)).rejects.toThrow(
        'No roles assigned to this user',
      );
    },
  );

  it('FR-004 the labelled teacher reads as before, without a grant', async () => {
    const w = await world();
    seedLabel(w, 'teacher', SCHOOL_A);
    await expect(read(w, 'own')).resolves.toMatchObject({ id: 'own' });
    await expect(read(w, 'other-class')).rejects.toThrow(
      'You can only modify an assessment for a class/subject you teach',
    );
  });
});
