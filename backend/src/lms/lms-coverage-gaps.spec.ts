import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { LmsAssignmentsService } from './lms-assignments.service';
import { resolveMaterialClassIdsForCaller } from './lms-material-access.helper';
import {
  mapCreatedCourseMaterial,
  resolveMaterialOrganizationId,
} from './lms-material-create.helper';
import { materialStorageKey } from './lms-material-object-delete.helper';
import { LmsMaterialsController } from './lms-materials.controller';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { loadCompleteStudentProgress } from './lms-progress-complete-read.helper';
import { assertLmsRefsInTenant, authorizeLmsRefs } from './lms-refs-guard';
import { assertLmsSubmitAllowed } from './lms-submit-policy.helper';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL as F67_SCHOOL,
  TENANT as F67_TENANT,
  actorOf as f67ActorOf,
  codeOf as f67CodeOf,
  uuid as f67Uuid,
} from './lms-discussion.spec-helper';

const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

function lmsRefsPrisma() {
  return {
    courses: { findFirst: jest.fn() },
    course_offerings: { findFirst: jest.fn() },
    subjects: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
  } as unknown as PrismaService;
}

describe('LMS old coverage gap contracts', () => {
  describe('reference ownership and organization pairing', () => {
    it('tenant-checks every supplied LMS reference before a write', async () => {
      const prisma = lmsRefsPrisma();
      (prisma.courses.findFirst as jest.Mock).mockResolvedValue({
        id: 'course-a',
      });
      (prisma.course_offerings.findFirst as jest.Mock).mockResolvedValue({
        id: 'offering-a',
      });
      (prisma.subjects.findFirst as jest.Mock).mockResolvedValue({
        id: 'subject-a',
      });
      (prisma.classes.findFirst as jest.Mock).mockResolvedValue({
        id: 'class-a',
      });

      await expect(
        assertLmsRefsInTenant(prisma, 'tenant-a', {
          course_id: 'course-a',
          course_offering_id: 'offering-a',
          subject_id: 'subject-a',
          class_id: 'class-a',
        }),
      ).resolves.toBeUndefined();
      expect(prisma.courses.findFirst).toHaveBeenCalledWith({
        where: { id: 'course-a', tenant_id: 'tenant-a' },
        select: { id: true },
      });
      expect(prisma.course_offerings.findFirst).toHaveBeenCalledWith({
        where: { id: 'offering-a', tenant_id: 'tenant-a' },
        select: { id: true },
      });
      expect(prisma.subjects.findFirst).toHaveBeenCalledWith({
        where: { id: 'subject-a', tenant_id: 'tenant-a' },
        select: { id: true },
      });
      expect(prisma.classes.findFirst).toHaveBeenCalledWith({
        where: { id: 'class-a', tenant_id: 'tenant-a' },
        select: { id: true },
      });
    });

    it('fails before later lookups when a supplied reference is foreign', async () => {
      const prisma = lmsRefsPrisma();
      (prisma.courses.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        assertLmsRefsInTenant(prisma, 'tenant-a', {
          course_id: 'foreign-course',
          subject_id: 'subject-a',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.subjects.findFirst).not.toHaveBeenCalled();
    });

    it('skips every reference lookup when optional references are absent', async () => {
      const prisma = lmsRefsPrisma();

      await expect(
        assertLmsRefsInTenant(prisma, 'tenant-a', {}),
      ).resolves.toBeUndefined();
      expect(prisma.courses.findFirst).not.toHaveBeenCalled();
      expect(prisma.course_offerings.findFirst).not.toHaveBeenCalled();
      expect(prisma.subjects.findFirst).not.toHaveBeenCalled();
      expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    });

    it('rejects a foreign offering independently of the optional course', async () => {
      const prisma = lmsRefsPrisma();
      (prisma.course_offerings.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        authorizeLmsRefs(
          prisma,
          'tenant-a',
          { course_offering_id: 'foreign-offering' },
          ADMIN_ROWS,
          ['admin'],
        ),
      ).rejects.toThrow('course offering is not in your tenant');
    });

    it('rejects an offering that belongs to a different supplied course', async () => {
      const prisma = lmsRefsPrisma();
      (prisma.courses.findFirst as jest.Mock).mockResolvedValue({
        id: 'course-a',
      });
      (prisma.course_offerings.findFirst as jest.Mock).mockResolvedValue({
        id: 'offering-b',
        course_id: 'course-b',
      });

      await expect(
        authorizeLmsRefs(
          prisma,
          'tenant-a',
          { course_id: 'course-a', course_offering_id: 'offering-b' },
          ADMIN_ROWS,
          ['admin'],
        ),
      ).rejects.toThrow('does not belong to that course');
    });

    it('rejects a class and subject anchored to different schools', async () => {
      const prisma = lmsRefsPrisma();
      (prisma.classes.findFirst as jest.Mock).mockResolvedValue({
        id: 'class-a',
        organization_id: 'school-a',
      });
      (prisma.subjects.findFirst as jest.Mock).mockResolvedValue({
        id: 'subject-b',
        departments: { organization_id: 'school-b' },
      });

      await expect(
        authorizeLmsRefs(
          prisma,
          'tenant-a',
          { class_id: 'class-a', subject_id: 'subject-b' },
          [{ role: 'admin', organization_id: 'school-a' }],
          ['admin'],
        ),
      ).rejects.toThrow('belong to different schools');
    });
  });

  describe('material and progress edge contracts', () => {
    it('preserves an already-authoritative material organization', async () => {
      const prisma = {
        organizations: { findMany: jest.fn() },
      } as unknown as PrismaService;
      await expect(
        resolveMaterialOrganizationId(prisma, 'tenant-a', 'school-a'),
      ).resolves.toBe('school-a');
      expect(prisma.organizations.findMany).not.toHaveBeenCalled();
    });

    it('requires an explicit target in a tenant with multiple schools', async () => {
      const prisma = {
        organizations: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'school-a' }, { id: 'school-b' }]),
        },
      } as unknown as PrismaService;
      await expect(
        resolveMaterialOrganizationId(prisma, 'tenant-a', null),
      ).rejects.toThrow('required in a multi-school tenant');
    });

    it('maps absent material visibility to the documented learner default', () => {
      const now = new Date('2026-01-01T00:00:00.000Z');
      expect(
        mapCreatedCourseMaterial({
          id: 'material-a',
          tenant_id: 'tenant-a',
          organization_id: 'school-a',
          course_id: null,
          subject_id: null,
          class_id: null,
          title: 'Notes',
          description: null,
          material_type: 'document',
          file_url: null,
          external_url: null,
          file_size_bytes: null,
          duration_seconds: null,
          uploaded_by: 'teacher-a',
          visibility: '',
          display_order: null,
          created_at: now,
          updated_at: now,
        } as never),
      ).toMatchObject({ visibility: 'students_only', file_size_bytes: null });
    });

    it('returns no learner class scope when the student profile is absent', async () => {
      const prisma = {
        students: { findFirst: jest.fn().mockResolvedValue(null) },
        student_enrollments: { findMany: jest.fn() },
      } as unknown as PrismaService;

      await expect(
        resolveMaterialClassIdsForCaller(
          prisma,
          'missing-student-user',
          'tenant-a',
          ['student'] as never,
        ),
      ).resolves.toEqual([]);
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    });

    it('rejects an empty public-storage URL as having no object key', () => {
      expect(
        materialStorageKey(
          'https://example.supabase.co/storage/v1/object/public/uploads/',
        ),
      ).toBeNull();
    });

    it('short-circuits class material reads when the caller has no audience', async () => {
      const prisma = {
        course_materials: { findMany: jest.fn() },
      } as unknown as PrismaService;
      const service = new LmsMaterialsQueryService(prisma);

      await expect(
        service.listRawForClass({
          tenantId: 'tenant-a',
          userId: undefined,
          userRoles: [],
          classId: 'class-a',
        }),
      ).resolves.toEqual({
        data: [],
        meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      });
      expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('globally orders batched progress with null access times first', async () => {
      const materialIds = Array.from(
        { length: 501 },
        (_, index) => `m-${index}`,
      );
      const prisma = {
        material_progress: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              { id: 'null-b', last_accessed_at: null },
              { id: 'null-a', last_accessed_at: null },
            ])
            .mockResolvedValueOnce([
              {
                id: 'dated-a',
                last_accessed_at: new Date('2026-01-01T00:00:00.000Z'),
              },
            ]),
        },
      } as unknown as PrismaService;

      const rows = await loadCompleteStudentProgress(
        prisma,
        'tenant-a',
        'student-a',
        materialIds,
      );
      expect(rows.map((row) => row.id)).toEqual([
        'null-b',
        'null-a',
        'dated-a',
      ]);
    });
  });

  describe('write-race and submit-policy failures', () => {
    function assignmentServicePrisma() {
      return {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-a' }),
        },
        lms_assignments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'assignment-a',
            created_by: 'admin-a',
            course_id: null,
            course_offering_id: null,
            subject_id: null,
            class_id: null,
          }),
          updateMany: jest.fn(),
        },
        courses: { findFirst: jest.fn() },
        course_offerings: { findFirst: jest.fn() },
        subjects: { findFirst: jest.fn() },
        classes: { findFirst: jest.fn() },
        user_roles: { findMany: jest.fn().mockResolvedValue(ADMIN_ROWS) },
      } as unknown as PrismaService;
    }

    it('rejects an assignment update whose identity changed before CAS', async () => {
      const prisma = assignmentServicePrisma();
      (prisma.lms_assignments.updateMany as jest.Mock).mockResolvedValue({
        count: 0,
      });
      const service = new LmsAssignmentsService(prisma);

      await expect(
        service.update(
          'admin-a',
          'assignment-a',
          { title: 'Changed' },
          ADMIN_ROWS,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects an assignment update whose post-CAS row cannot be reloaded', async () => {
      const prisma = assignmentServicePrisma();
      (prisma.lms_assignments.findFirst as jest.Mock)
        .mockResolvedValueOnce({
          id: 'assignment-a',
          created_by: 'admin-a',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(null);
      (prisma.lms_assignments.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });
      const service = new LmsAssignmentsService(prisma);

      await expect(
        service.update(
          'admin-a',
          'assignment-a',
          { title: 'Changed' },
          ADMIN_ROWS,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it.each([
      [
        'missing offering',
        { course_id: null, course_offering_id: 'offering-a' },
        null,
        'cannot be authorized',
      ],
      [
        'inconsistent course',
        { course_id: 'course-a', course_offering_id: 'offering-b' },
        { course_id: 'course-b' },
        'audience is inconsistent',
      ],
    ])(
      'rejects a %s submit audience',
      async (_name, refs, offering, message) => {
        const prisma = {
          lms_assignments: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'assignment-a',
              class_id: null,
              due_date: null,
              is_published: true,
              allow_late_submission: false,
              ...refs,
            }),
          },
          course_offerings: {
            findFirst: jest.fn().mockResolvedValue(offering),
          },
        } as unknown as PrismaService;

        await expect(
          assertLmsSubmitAllowed(prisma, {
            assignmentId: 'assignment-a',
            tenantId: 'tenant-a',
            studentId: 'student-a',
            now: new Date('2026-01-01T00:00:00.000Z'),
          }),
        ).rejects.toThrow(message);
      },
    );

    it('fails every material write when its identity CAS loses', async () => {
      const material = {
        id: 'material-a',
        tenant_id: 'tenant-a',
        organization_id: 'school-a',
        uploaded_by: 'admin-a',
        file_url: null,
        title: 'Notes',
        category: 'notes',
        description: null,
        description_locale: null,
        uploader_assignment_version: 'sa1:test',
        publication_state: 'draft',
        publication_version_no: 1,
      };
      const prismaBase: any = {
        course_materials: {
          findFirst: jest.fn().mockResolvedValue(material),
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        lms_material_publication_versions: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        lms_content_policies: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'policy-1',
            categories: ['notes'],
            locales: ['en'],
            description_min_chars: 0,
            description_max_chars: 500,
            review_separation_required: false,
          }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'admin', organization_id: null }]),
        },
        ...auditFactsFake(),
        audit_logs: { create: jest.fn() },
      };
      prismaBase.$transaction = jest.fn((fn: any) => fn(prismaBase));
      const prisma = prismaBase as unknown as PrismaService;
      const request = {
        user: { sub: 'admin-a', tenant_id: 'tenant-a' },
        authorizedRoleRows: ADMIN_ROWS,
      } as never;
      const materials = new LmsMaterialsController(prisma, {
        getClient: jest.fn().mockReturnValue({}),
      } as never);
      const writes = new LmsMaterialsWriteController(
        new LmsMaterialDraftService(prisma),
      );

      await expect(
        materials.deleteMaterial('material-a', request),
      ).rejects.toBeInstanceOf(ConflictException);
      // FR-008/FR-009/US-66.5: files are off, so the file purge never races.
      await expect(
        materials.deleteMaterialFile('material-a', request),
      ).rejects.toMatchObject({ status: 404 });
      // FR-009: the draft edit is a compare-and-set on the version; losing it is a 409.
      await expect(
        writes.editDraft(
          'material-a',
          { base_version: 1, title: 'New' },
          request,
        ),
      ).rejects.toMatchObject({ status: 409 });
    });
  });
});

describe('BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives', () => {
  it('BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan', async () => {
    const db = new MemoryDb();
    const port = new MemoryPort();
    const retention = new LmsDiscussionRetentionService(db.engine(), port);
    const author = f67Uuid();
    const worker = f67ActorOf(f67Uuid());
    const topic = port.seed(author);
    const ordinary = port.seed(author, topic);
    const held = port.seed(author, topic);
    const sealed = port.seed(author, topic);
    const scope = { tenant_id: F67_TENANT, organization_id: F67_SCHOOL };
    const planId = f67Uuid();
    // Given a synthetic approved plan over ordinary content, held evidence
    // and a protected safeguarding record; no period is supplied or invented.
    db.tables.lms_discussion_retention_plans.push({
      id: planId,
      ...scope,
      purpose: 'discussion_content',
      status: 'approved',
      approved_at: new Date(),
      approved_by: f67Uuid(),
      policy_ref: 'synthetic LB-08 matrix',
    });
    for (const [kind, id] of [
      ['contribution', ordinary],
      ['contribution', held],
      ['safeguarding_evidence', sealed],
    ]) {
      db.tables.lms_discussion_retention_plan_items.push({
        id: f67Uuid(),
        ...scope,
        plan_id: planId,
        item_kind: kind,
        contribution_id: id,
      });
    }
    db.tables.lms_discussion_corrections.push({
      id: f67Uuid(),
      ...scope,
      contribution_id: ordinary,
      version: 2,
      body: 'correction copy',
    });
    db.tables.lms_discussion_holds.push({
      id: f67Uuid(),
      ...scope,
      contribution_id: held,
      hold_ref: 'lawful hold',
      released_at: null,
    });

    // When the worker with the separate retention capability executes it.
    const run = await retention.execute(worker, planId, {
      intent_id: f67Uuid(),
    });

    // Then only the permitted copy set is deleted; thread rows remain.
    expect(run).toEqual({
      plan_id: planId,
      completed: 1,
      excepted: 2,
      remaining: 0,
    });
    expect(port.redacted).toEqual([ordinary]);
    expect(
      [topic, ordinary, held, sealed].every((id) => port.posts.has(id)),
    ).toBe(true);
    expect(db.tables.lms_discussion_corrections[0].body).not.toBe(
      'correction copy',
    );
    // And the hold is preserved and the sealed record is not purged.
    expect(port.posts.get(held)?.body).toBe('text');
    expect(port.posts.get(sealed)?.body).toBe('text');
    expect(db.tables.lms_discussion_holds[0].released_at).toBeNull();
    // And every copy has exactly one recorded completed or excepted outcome.
    expect(
      db.tables.lms_retention_outcomes.map((o) => [
        o.contribution_id,
        o.outcome,
        o.exception_reason,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [ordinary, 'completed', null],
        [held, 'excepted', 'hold'],
        [sealed, 'excepted', 'sealed_partition'],
      ]),
    );
    expect(db.count('lms_retention_outcomes')).toBe(3);
    // A re-run repeats no work; an unapproved plan is refused.
    expect(
      await retention.execute(worker, planId, { intent_id: f67Uuid() }),
    ).toMatchObject({ completed: 0, excepted: 0, remaining: 0 });
    db.tables.lms_discussion_retention_plans[0].status = 'draft';
    expect(
      await f67CodeOf(
        retention.execute(worker, planId, { intent_id: f67Uuid() }),
      ),
    ).toBe('LMS.RETENTION.PLAN_NOT_APPROVED');
  });
});
