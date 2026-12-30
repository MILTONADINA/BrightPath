import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { LmsAssignmentsService } from './lms-assignments.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  scenario0634,
  scenario0635,
} from './lms-assignment-model-anchor-scenarios.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const D = new Date('2026-01-01T00:00:00.000Z');

function assignmentRow(over: Record<string, unknown> = {}) {
  return {
    id: 'a1',
    tenant_id: 't1',
    course_id: 'c1',
    course_offering_id: null,
    subject_id: null,
    class_id: null,
    title: 'HW',
    description: 'do it',
    instructions: null,
    max_score: 100,
    due_date: D,
    allow_late_submission: true,
    late_penalty_percent: 10,
    created_by: 'u1',
    is_published: false,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

describe('LmsAssignmentsService', () => {
  let service: LmsAssignmentsService;
  let prisma: any;
  const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
  const TEACHER_ROWS = [{ role: 'teacher', organization_id: null }];

  beforeEach(async () => {
    prisma = staffedAt(
      {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        profiles: { findUnique: jest.fn() },
        students: { findFirst: jest.fn() },
        lms_assignments: {
          create: jest.fn(),
          findFirst: jest.fn(),
          updateMany: jest.fn(),
        },
        user_roles: { findMany: jest.fn().mockResolvedValue(ADMIN_ROWS) },
        class_subjects: {
          findFirst: jest.fn(),
          findMany: jest.fn().mockResolvedValue([]),
        },
        assignment_submissions: { findFirst: jest.fn() },
        // R67: assertLmsRefsInTenant findFirst-validates each FK in the caller's
        // tenant. Default: every ref resolves (guard passes) so the happy-path
        // create/update tests proceed; foreign-ref cases override with null.
        courses: {
          findFirst: jest.fn(async ({ where }: any) => ({ id: where.id })),
        },
        course_offerings: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'co1', course_id: 'c2' }),
        },
        subjects: {
          findFirst: jest.fn().mockResolvedValue({
            id: 's1',
            departments: { organization_id: 'o1' },
          }),
        },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'cl1', organization_id: 'o1' }),
        },
      },
      'school-x',
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsAssignmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LmsAssignmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    const CLASS_SUBJECT = { class_id: 'cl1', subject_id: 's1' } as const;

    it('returns null when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(
        await service.create('u1', {
          title: 't',
          description: 'd',
          ...CLASS_SUBJECT,
        }),
      ).toBeNull();
      expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('creates with tenant, school, anchor kind and created_by from the server and maps decimals/dates', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.create.mockResolvedValue(
        assignmentRow({
          course_id: null,
          class_id: 'cl1',
          subject_id: 's1',
          anchor_kind: 'class_subject',
          organization_id: 'o1',
          allow_late_submission: false,
          late_penalty_percent: null,
        }),
      );
      const out = await service.create(
        'u1',
        {
          title: 'HW',
          description: 'do it',
          ...CLASS_SUBJECT,
          max_score: 100,
          due_date: '2026-01-01T00:00:00.000Z',
          created_by: 'HACKER',
        },
        ADMIN_ROWS,
      );
      const arg = prisma.lms_assignments.create.mock.calls[0][0].data;
      expect(arg.tenant_id).toBe('t1');
      expect(arg.created_by).toBe('u1');
      expect(arg.organization_id).toBe('o1');
      expect(arg.anchor_kind).toBe('class_subject');
      expect(arg.course_id).toBeNull();
      expect(arg.lifecycle_state).toBe('draft');
      expect(arg.creator_assignment_version).toMatch(/^roles:|^staff:/);
      expect(String(arg.max_score)).toBe('100');
      expect(arg.due_date).toBeInstanceOf(Date);
      expect(arg).not.toHaveProperty('late_penalty_percent');
      expect(arg).not.toHaveProperty('allow_late_submission');
      expect(arg).not.toHaveProperty('is_published');
      expect(out).toMatchObject({
        id: 'a1',
        max_score: 100,
        anchor_kind: 'class_subject',
        organization_id: 'o1',
        late_penalty_percent: null,
        allow_late_submission: false,
        is_published: false,
      });
    });

    it('interprets an offset-less due time in the tenant timezone', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.lms_assignments.create.mockResolvedValue(assignmentRow());

      await service.create(
        'u1',
        {
          title: 'HW',
          description: 'do it',
          course_offering_id: 'co1',
          due_date: '2026-09-01T23:59',
        },
        ADMIN_ROWS,
      );

      expect(
        prisma.lms_assignments.create.mock.calls[0][0].data.due_date,
      ).toEqual(new Date('2026-09-01T20:59:00.000Z'));
    });

    it("R67: a class that is not in the caller's tenant answers 404 and writes nothing", async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.classes.findFirst.mockResolvedValueOnce(null); // foreign class
      await expect(
        service.create('u1', {
          title: 't',
          description: 'd',
          ...CLASS_SUBJECT,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('leaves optional numeric/date fields null/undefined when omitted', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.create.mockResolvedValue(
        assignmentRow({
          max_score: null,
          due_date: null,
          late_penalty_percent: null,
          allow_late_submission: null,
        }),
      );
      const out = await service.create(
        'u1',
        { title: 't', description: 'd', ...CLASS_SUBJECT },
        ADMIN_ROWS,
      );
      const arg = prisma.lms_assignments.create.mock.calls[0][0].data;
      expect(arg.max_score).toBeUndefined();
      expect(arg.due_date).toBeNull();
      expect(out).toMatchObject({
        max_score: 0,
        due_date: null,
        late_penalty_percent: null,
        allow_late_submission: false,
      });
    });
  });

  describe('update', () => {
    it('throws 404 when the assignment is not in the tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.update('u1', 'a1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it('throws 404 when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.update('u1', 'a1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lms_assignments.findFirst).not.toHaveBeenCalled();
    });

    it('R67: rejects an update re-pointing at a foreign class (FK-tenant guard)', async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
        course_id: null,
        course_offering_id: null,
        subject_id: null,
        class_id: null,
      });
      prisma.classes.findFirst.mockResolvedValueOnce(null); // foreign class
      await expect(
        service.update('u1', 'a1', { class_id: 'foreign' }, ADMIN_ROWS),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it("R14: a plain teacher cannot modify ANOTHER teacher's assignment (object-level authz)", async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'other-teacher',
        course_id: null,
        course_offering_id: null,
        subject_id: null,
        class_id: null,
      });
      await expect(
        service.update('u1', 'a1', { is_published: false }, TEACHER_ROWS),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it('R14: a privileged role (admin) may modify any assignment', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce({
          id: 'a1',
          created_by: 'other-teacher',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(assignmentRow());
      prisma.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'a1', { is_published: false }, ADMIN_ROWS);
      expect(prisma.lms_assignments.updateMany).toHaveBeenCalled();
    });

    it('applies every provided field after asserting ownership', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce({
          id: 'a1',
          created_by: 'u1',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(
          assignmentRow({
            course_id: 'c2',
            course_offering_id: 'co1',
            subject_id: 's1',
            class_id: 'cl1',
          }),
        );
      prisma.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
      await service.update(
        'u1',
        'a1',
        {
          course_id: 'c2',
          course_offering_id: 'co1',
          subject_id: 's1',
          class_id: 'cl1',
          title: 'New',
          description: 'new',
          instructions: 'go',
          max_score: 50,
          due_date: '2026-02-02T00:00:00.000Z',
          allow_late_submission: false,
          late_penalty_percent: 5,
          is_published: true,
        },
        ADMIN_ROWS,
      );
      const data = prisma.lms_assignments.updateMany.mock.calls[0][0].data;
      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 't1' },
        select: {
          id: true,
          created_by: true,
          course_id: true,
          course_offering_id: true,
          subject_id: true,
          class_id: true,
          anchor_kind: true,
          lifecycle_state: true,
          assignment_version: true,
        },
      });
      expect(data.course_id).toBe('c2');
      expect(data.due_date).toBeInstanceOf(Date);
      expect(String(data.max_score)).toBe('50');
      expect(String(data.late_penalty_percent)).toBe('5');
      expect(data.is_published).toBe(true);
    });

    it('clears due_date when explicitly set to null and skips omitted fields', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce({
          id: 'a1',
          created_by: 'u1',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(assignmentRow({ due_date: null }));
      prisma.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'a1', { due_date: null as any }, ADMIN_ROWS);
      const data = prisma.lms_assignments.updateMany.mock.calls[0][0].data;
      expect(data.due_date).toBeNull();
      expect(data.title).toBeUndefined();
      expect(data.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('mySubmission', () => {
    it('returns null with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.mySubmission('u1', 'a1')).toBeNull();
    });

    it('returns null when the caller has no student row', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue(null);
      expect(await service.mySubmission('u1', 'a1')).toBeNull();
      expect(prisma.assignment_submissions.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when there is no submission', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      expect(await service.mySubmission('u1', 'a1')).toBeNull();
    });

    it('maps a found submission (array file_urls, numeric score)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        id: 'sub1',
        tenant_id: 't1',
        assignment_id: 'a1',
        student_id: 'stud1',
        submission_text: 'answer',
        file_urls: ['f1', 'f2'],
        submitted_at: D,
        status: 'submitted',
        score: 88,
        feedback: 'good',
        graded_by: 'teacher1',
        graded_at: D,
        created_at: D,
        updated_at: D,
      });
      const out = await service.mySubmission('u1', 'a1');
      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', assignment_id: 'a1', student_id: 'stud1' },
      });
      expect(out).toMatchObject({
        id: 'sub1',
        file_urls: ['f1', 'f2'],
        score: 88,
        submitted_at: D.toISOString(),
        graded_at: D.toISOString(),
      });
    });

    it('maps null file_urls/score/dates gracefully', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        id: 'sub1',
        tenant_id: 't1',
        assignment_id: 'a1',
        student_id: 'stud1',
        submission_text: null,
        file_urls: null,
        submitted_at: null,
        status: 'draft',
        score: null,
        feedback: null,
        graded_by: null,
        graded_at: null,
        created_at: D,
        updated_at: D,
      });
      const out = await service.mySubmission('u1', 'a1');
      expect(out).toMatchObject({
        file_urls: null,
        score: null,
        submitted_at: null,
        graded_at: null,
      });
    });
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
  const TEACHER_X = [{ role: 'teacher', organization_id: 'school-x' }];
  let prisma: any;
  let service: LmsAssignmentsService;

  beforeEach(() => {
    prisma = staffedAt(
      {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
        },
        user_roles: { findMany: jest.fn().mockResolvedValue(ADMIN_ROWS) },
        class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
        course_offerings: {
          findFirst: jest.fn().mockResolvedValue({ id: 'co1' }),
        },
        subjects: {
          findFirst: jest.fn().mockResolvedValue({
            id: 's1',
            departments: { organization_id: 'school-x' },
          }),
        },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'cl1', organization_id: 'school-x' }),
        },
        lms_assignments: {
          create: jest.fn().mockResolvedValue(assignmentRow()),
          findFirst: jest.fn(),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      },
      'school-x',
    );
    service = new LmsAssignmentsService(prisma);
  });

  const base = { title: 'HW', description: 'do it' };
  const createCode = async (dto: Record<string, unknown>, rows = ADMIN_ROWS) =>
    service.create('u1', { ...base, ...dto } as never, rows).catch((e) => e);

  it('FR-001: no anchor, both anchors, a lone class, a lone subject and course_id are refused with ASSIGNMENT_ANCHOR_INVALID before any read', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{}, 'no_anchor'],
      [
        { course_offering_id: 'co1', class_id: 'cl1', subject_id: 's1' },
        'both_anchors',
      ],
      [{ course_offering_id: 'co1', class_id: 'cl1' }, 'both_anchors'],
      [{ class_id: 'cl1' }, 'incomplete_class_subject'],
      [{ subject_id: 's1' }, 'incomplete_class_subject'],
      [
        { course_id: 'c1', class_id: 'cl1', subject_id: 's1' },
        'course_id_not_an_anchor',
      ],
      [{ course_id: 'c1' }, 'course_id_not_an_anchor'],
    ];
    for (const [dto, reason] of cases) {
      const error = await createCode(dto);
      expect(error).toMatchObject({
        code: 'ASSIGNMENT_ANCHOR_INVALID',
        details: { reason },
      });
      expect(error.getStatus()).toBe(400);
    }
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    expect(prisma.subjects.findFirst).not.toHaveBeenCalled();
    expect(prisma.course_offerings.findFirst).not.toHaveBeenCalled();
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('US-65.1: a class and a subject from different schools are refused with a typed anchor error and no row', async () => {
    prisma.subjects.findFirst.mockResolvedValue({
      id: 's1',
      departments: { organization_id: 'school-y' },
    });
    const error = await createCode(
      { class_id: 'cl1', subject_id: 's1' },
      TEACHER_X,
    );
    expect(error).toMatchObject({
      code: 'ASSIGNMENT_ANCHOR_INVALID',
      details: { reason: 'cross_school' },
    });
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('US-65.1: an anchor in another tenant or a school the caller holds no role in answers 404, never 403', async () => {
    prisma.subjects.findFirst.mockResolvedValueOnce(null);
    expect(
      await createCode({ class_id: 'cl1', subject_id: 's1' }),
    ).toBeInstanceOf(NotFoundException);
    prisma.course_offerings.findFirst.mockResolvedValueOnce(null);
    expect(await createCode({ course_offering_id: 'co1' })).toBeInstanceOf(
      NotFoundException,
    );
    // The caller is a teacher of school X only; the class belongs to school B.
    prisma.classes.findFirst.mockResolvedValue({
      id: 'cl1',
      organization_id: 'school-b',
    });
    prisma.subjects.findFirst.mockResolvedValue({
      id: 's1',
      departments: null,
    });
    expect(
      await createCode({ class_id: 'cl1', subject_id: 's1' }, TEACHER_X),
    ).toBeInstanceOf(NotFoundException);
    // Every lookup carries the caller's tenant.
    expect(prisma.classes.findFirst.mock.calls[0][0].where.tenant_id).toBe(
      't1',
    );
    expect(prisma.subjects.findFirst.mock.calls[0][0].where.tenant_id).toBe(
      't1',
    );
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('US-65.1: a valid class+subject creates a draft with one anchor, the school and the creator assignment version', async () => {
    await service.create(
      'u1',
      { ...base, class_id: 'cl1', subject_id: 's1' },
      ADMIN_ROWS,
    );
    const data = prisma.lms_assignments.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'school-x',
      anchor_kind: 'class_subject',
      class_id: 'cl1',
      subject_id: 's1',
      course_id: null,
      course_offering_id: null,
      lifecycle_state: 'draft',
    });
    expect(data.creator_assignment_version).toMatch(/^(staff|roles):/);
  });

  it('US-65.1: a teaching-assignment row binds the creator version to its digest and a changed row changes it', async () => {
    const row = {
      id: 'cs1',
      updated_at: new Date('2026-01-01'),
      effective_to: null,
    };
    prisma.class_subjects.findMany.mockResolvedValueOnce([row]);
    await service.create(
      'u1',
      { ...base, class_id: 'cl1', subject_id: 's1' },
      ADMIN_ROWS,
    );
    prisma.class_subjects.findMany.mockResolvedValueOnce([
      { ...row, updated_at: new Date('2026-02-02') },
    ]);
    await service.create(
      'u1',
      { ...base, class_id: 'cl1', subject_id: 's1' },
      ADMIN_ROWS,
    );
    const [first, second] = prisma.lms_assignments.create.mock.calls.map(
      (c: any) => c[0].data.creator_assignment_version,
    );
    expect(first).toMatch(/^staff:[0-9a-f]{32}$/);
    expect(second).toMatch(/^staff:[0-9a-f]{32}$/);
    expect(first).not.toBe(second);
  });

  it('FR-002: a late penalty, late switch or publish flag on create is refused and never written', async () => {
    for (const extra of [
      { late_penalty_percent: 10 },
      { allow_late_submission: true },
      { is_published: true },
    ]) {
      expect(
        await createCode({ class_id: 'cl1', subject_id: 's1', ...extra }),
      ).toMatchObject({ code: 'ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN' });
    }
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
  });

  describe('US-65.2 draft edits', () => {
    const draft = {
      id: 'a1',
      created_by: 'u1',
      course_id: null,
      course_offering_id: null,
      subject_id: 's1',
      class_id: 'cl1',
      anchor_kind: 'class_subject',
      lifecycle_state: 'draft',
      assignment_version: 3,
    };

    it('a published assignment is refused with 409 ASSIGNMENT_PUBLISHED_IMMUTABLE and nothing is written', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValueOnce({
        ...draft,
        lifecycle_state: 'published',
      });
      const error = await service
        .update('u1', 'a1', { due_date: '2026-12-01T10:00:00Z' }, ADMIN_ROWS)
        .catch((e) => e);
      expect(error).toMatchObject({ code: 'ASSIGNMENT_PUBLISHED_IMMUTABLE' });
      expect(error.getStatus()).toBe(409);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it('a draft edit compare-and-sets on the version and bumps it', async () => {
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce(draft)
        .mockResolvedValueOnce(assignmentRow({ assignment_version: 4 }));
      await service.update(
        'u1',
        'a1',
        { title: 'New', base_version: 3 },
        ADMIN_ROWS,
      );
      const call = prisma.lms_assignments.updateMany.mock.calls[0][0];
      expect(call.where).toMatchObject({
        id: 'a1',
        tenant_id: 't1',
        lifecycle_state: 'draft',
        assignment_version: 3,
      });
      expect(call.data.assignment_version).toEqual({ increment: 1 });
      expect(call.data).not.toHaveProperty('late_penalty_percent');
      expect(call.data).not.toHaveProperty('is_published');
    });

    it('a stale base_version or a lost race answers 409 ASSIGNMENT_VERSION_CONFLICT', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValueOnce(draft);
      expect(
        await service
          .update('u1', 'a1', { title: 'x', base_version: 2 }, ADMIN_ROWS)
          .catch((e) => e),
      ).toMatchObject({
        code: 'ASSIGNMENT_VERSION_CONFLICT',
        details: { current_version: 3 },
      });
      prisma.lms_assignments.findFirst.mockResolvedValueOnce(draft);
      prisma.lms_assignments.updateMany.mockResolvedValueOnce({ count: 0 });
      expect(
        await service
          .update('u1', 'a1', { title: 'x' }, ADMIN_ROWS)
          .catch((e) => e),
      ).toMatchObject({ code: 'ASSIGNMENT_VERSION_CONFLICT' });
    });

    it('re-pointing a draft at a second anchor family is refused', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValueOnce(draft);
      expect(
        await service
          .update('u1', 'a1', { course_offering_id: 'co1' }, ADMIN_ROWS)
          .catch((e) => e),
      ).toMatchObject({ code: 'ASSIGNMENT_ANCHOR_INVALID' });
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor', async () => {
    // LmsAssignmentsService.create: a typed anchor refusal and no row; one valid anchor
    // stores a draft with the creator's staff-assignment version.
    await scenario0634();
  });

  it('BP-BLUEPRINT-0635-AC-001: Change the due window or rubric after publication', async () => {
    // LmsAssignmentsService.update refuses an in-place edit of a published assignment; the
    // change is a reasoned superseding version through the extension service.
    await scenario0635();
  });
});
