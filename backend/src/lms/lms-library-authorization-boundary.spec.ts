import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { admitLmsMigrations } from './lms-migration-admission.helper';

const MIGRATIONS_DIR = resolve(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
);
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { LibraryBorrowingsService } from '../library/library-borrowings.service';
import {
  assertResourceReadable,
  buildResourceListWhere,
} from '../library/library-resource-access.helper';
import { LmsAssignmentsController } from './lms-assignments.controller';
import { LmsAssignmentsService } from './lms-assignments.service';
import { LmsForumsService } from './lms-forums.service';
import { authorizeLmsMaterialTarget } from './lms-material-authorization.helper';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { LmsMaterialsController } from './lms-materials.controller';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { LmsReadsService } from './lms-reads.service';
import { assertLmsSubmitAllowed } from './lms-submit-policy.helper';

const NOW = new Date('2026-08-25T00:00:00.000Z');
const TEACHER_A = [{ role: 'teacher', organization_id: 'school-a' }];
const TEACHER_B = [{ role: 'teacher', organization_id: 'school-b' }];

function assignmentRow(over: Record<string, unknown> = {}) {
  return {
    id: 'assignment-1',
    tenant_id: 'tenant-1',
    course_id: null,
    course_offering_id: null,
    subject_id: 'subject-b',
    class_id: 'class-b',
    title: 'Work',
    description: null,
    instructions: null,
    max_score: null,
    due_date: null,
    allow_late_submission: false,
    late_penalty_percent: null,
    created_by: 'other-author',
    is_published: false,
    created_at: NOW,
    updated_at: NOW,
    ...over,
  };
}

function materialRow(over: Record<string, unknown> = {}) {
  return {
    id: 'material-1',
    tenant_id: 'tenant-1',
    organization_id: 'school-b',
    course_id: null,
    subject_id: null,
    class_id: 'class-b',
    material_type: 'document',
    title: 'Notes',
    description: null,
    file_url: null,
    external_url: null,
    file_size_bytes: null,
    duration_seconds: null,
    uploaded_by: 'author-1',
    visibility: 'draft',
    category: 'notes',
    description_locale: null,
    source_kind: 'external',
    uploader_assignment_version: 'sa1:test',
    publication_state: 'draft',
    publication_version_no: 0,
    display_order: null,
    created_at: NOW,
    updated_at: NOW,
    ...over,
  };
}

describe('R123 U011 library/LMS authorization boundaries', () => {
  it('r123-000423 rejects a donated staff bypass and pins library loans to the target school', async () => {
    const prisma: any = {
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'victim-b',
          organization_id: 'school-b',
          profile_id: 'victim-profile',
        }),
        findMany: jest.fn(),
      },
      guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      staff: { findMany: jest.fn() },
      library_borrowings: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new LibraryBorrowingsService(prisma);
    const mixedRows = [
      ...TEACHER_A,
      { role: 'parent', organization_id: 'school-b' },
    ];

    await expect(
      service.findStudentBorrowings(
        'tenant-1',
        'actor-1',
        'victim-b',
        mixedRows,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.library_borrowings.findMany).not.toHaveBeenCalled();

    prisma.students.findFirst.mockResolvedValue({
      id: 'student-a',
      organization_id: 'school-a',
      profile_id: 'another-profile',
    });
    await service.findStudentBorrowings(
      'tenant-1',
      'actor-1',
      'student-a',
      TEACHER_A,
    );
    expect(prisma.library_borrowings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // Copy-level loans (book_id null) are pinned to the same school
        // through their copy; both branches carry the target school.
        where: {
          tenant_id: 'tenant-1',
          borrower_id: 'student-a',
          borrower_type: 'student',
          OR: [
            { library_books: { organization_id: 'school-a' } },
            {
              book_id: null,
              library_copies: { is: { organization_id: 'school-a' } },
            },
          ],
        },
      }),
    );
  });

  it('r123-000423 rejects the same mixed-role bypass before LMS progress is read', async () => {
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'victim-b',
          organization_id: 'school-b',
          profile_id: 'victim-profile',
        }),
      },
      guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      course_materials: { findMany: jest.fn() },
      material_progress: { findMany: jest.fn() },
    };
    const service = new LmsReadsService(prisma);

    await expect(
      service.studentProgress('actor-1', 'victim-b', undefined, [
        ...TEACHER_A,
        { role: 'parent', organization_id: 'school-b' },
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
    expect(prisma.material_progress.findMany).not.toHaveBeenCalled();
  });

  it('r123-000425 keeps published and explicitly granted resources tenant-wide', async () => {
    const published = {
      id: 'published-b',
      organization_id: 'school-b',
      is_published: true,
      created_by: 'author-b',
    };
    const prisma: any = {
      user_roles: { findMany: jest.fn().mockResolvedValue(TEACHER_A) },
      resource_permissions: {
        findMany: jest.fn().mockResolvedValue([{ resource_id: 'granted-b' }]),
        findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
      },
      shared_resources: { findFirst: jest.fn().mockResolvedValue(published) },
    };
    const ctx = { tenantId: 'tenant-1', userId: 'actor-1', now: NOW };
    const where = await buildResourceListWhere(prisma, ctx);

    expect(where.OR).toContainEqual({ is_published: true });
    expect(where.OR).toContainEqual({ id: { in: ['granted-b'] } });
    await expect(
      assertResourceReadable(prisma, {
        ...ctx,
        resourceId: 'published-b',
      }),
    ).resolves.toEqual({ id: 'published-b' });
    expect(prisma.shared_resources.findFirst.mock.calls[0][0].where).toEqual({
      id: 'published-b',
      tenant_id: 'tenant-1',
      deleted_at: null,
    });

    prisma.shared_resources.findFirst.mockResolvedValue({
      ...published,
      id: 'granted-b',
      is_published: false,
    });
    await expect(
      assertResourceReadable(prisma, { ...ctx, resourceId: 'granted-b' }),
    ).resolves.toEqual({ id: 'granted-b' });
  });

  it('r123-000427 binds assignment, material, and forum creates to the referenced class school', async () => {
    const base: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      courses: { findFirst: jest.fn() },
      course_offerings: { findFirst: jest.fn() },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'subject-b',
          departments: { organization_id: 'school-b' },
        }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'class-b',
          organization_id: 'school-b',
        }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'school-a' }]),
      },
      lms_assignments: {
        create: jest.fn().mockResolvedValue(assignmentRow()),
      },
      course_materials: {
        create: jest.fn().mockResolvedValue(materialRow()),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'forum-1',
          tenant_id: 'tenant-1',
          course_id: null,
          subject_id: null,
          class_id: 'class-b',
          title: 'Forum',
          description: null,
          created_by: 'actor-1',
          is_locked: false,
          created_at: NOW,
          updated_at: NOW,
        },
      ]),
    };
    const assignments = new LmsAssignmentsService(base);
    const materials = new LmsMaterialsCreateService(base);
    const forums = new LmsForumsService(base);

    await expect(
      assignments.create(
        'actor-1',
        {
          title: 'Work',
          description: 'x',
          class_id: 'class-b',
          subject_id: 'subject-b',
        },
        TEACHER_A,
      ),
      // FR-001 / US-65.1: a school the caller holds no role in is foreign scope: 404.
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      materials.create(
        'actor-1',
        {
          title: 'Notes',
          material_type: 'document',
          class_id: 'class-b',
          subject_id: 'subject-b',
          category: 'notes',
          external_url: 'https://learn.example.org/a',
        },
        TEACHER_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // Feature 67 migration: the legacy forum create binds the route-authorizing
    // role rows to the class's school (authorizeLmsRefs, 403) before the raw
    // insert; legacy posts are bridged onto the reply transition elsewhere.
    await expect(
      forums.createForum(
        'actor-1',
        { title: 'Forum', class_id: 'class-b', subject_id: 'subject-b' } as never,
        TEACHER_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(base.lms_assignments.create).not.toHaveBeenCalled();
    expect(base.course_materials.create).not.toHaveBeenCalled();
    expect(base.$queryRaw).not.toHaveBeenCalled();
  });

  it('r123-000428 ignores non-route privilege and retains the assignment class snapshot', async () => {
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      lms_assignments: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(assignmentRow())
          .mockResolvedValueOnce(assignmentRow({ title: 'Changed' })),
        update: jest
          .fn()
          .mockResolvedValue(assignmentRow({ title: 'Changed' })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'class-b',
          organization_id: 'school-b',
        }),
      },
      courses: { findFirst: jest.fn() },
      course_offerings: { findFirst: jest.fn() },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'subject-b',
          departments: { organization_id: 'school-b' },
        }),
      },
      user_roles: { findMany: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
    };
    const controller = new LmsAssignmentsController(
      new LmsAssignmentsService(prisma),
    );
    await expect(
      controller.update('assignment-1', { title: 'Changed' }, {
        user: { sub: 'actor-1', tenant_id: 'tenant-1' },
        userRoles: ['teacher', 'exam_officer'],
        authorizedRoleRows: TEACHER_A,
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();

    prisma.lms_assignments.findFirst.mockReset();
    prisma.lms_assignments.findFirst
      .mockResolvedValueOnce(
        assignmentRow({ created_by: 'admin-b', class_id: 'class-b' }),
      )
      .mockResolvedValueOnce(
        assignmentRow({
          created_by: 'admin-b',
          class_id: 'class-b',
          title: 'Changed',
        }),
      );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-b' },
    ]);
    await controller.update('assignment-1', { title: 'Changed' }, {
      user: { sub: 'admin-b', tenant_id: 'tenant-1' },
      authorizedRoleRows: [{ role: 'admin', organization_id: 'school-b' }],
    } as never);
    expect(prisma.lms_assignments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'assignment-1',
          tenant_id: 'tenant-1',
          class_id: 'class-b',
          subject_id: 'subject-b',
        }),
      }),
    );

    prisma.lms_assignments.findFirst.mockReset();
    prisma.lms_assignments.findFirst.mockResolvedValue(
      assignmentRow({ created_by: 'admin-b' }),
    );
    prisma.lms_assignments.updateMany.mockClear();
    await expect(
      controller.update(
        'assignment-1',
        { class_id: null, subject_id: null } as never,
        {
          user: { sub: 'admin-b', tenant_id: 'tenant-1' },
          authorizedRoleRows: [{ role: 'admin', organization_id: 'school-b' }],
        } as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
  });

  it('r123-000428 scopes material lifecycle reads and writes to the target school', async () => {
    const prisma: any = {
      course_materials: {
        findFirst: jest
          .fn()
          .mockResolvedValue(materialRow({ uploaded_by: 'other-author' })),
        update: jest.fn().mockResolvedValue(materialRow()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-b' }]),
      },
    };
    const controller = new LmsMaterialsWriteController(
      new LmsMaterialDraftService(prisma),
    );
    await expect(
      controller.editDraft('material-1', { base_version: 0, title: 'New' }, {
        user: { sub: 'actor-1', tenant_id: 'tenant-1' },
        userRoles: ['admin', 'parent'],
        authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();

    prisma.course_materials.findFirst
      .mockReset()
      .mockResolvedValue(materialRow({ uploaded_by: 'admin-b' }));
    await controller.editDraft(
      'material-1',
      { base_version: 0, title: 'New' },
      {
        user: { sub: 'admin-b', tenant_id: 'tenant-1' },
        authorizedRoleRows: [{ role: 'admin', organization_id: 'school-b' }],
      } as never,
    );
    expect(prisma.course_materials.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'material-1',
          tenant_id: 'tenant-1',
          organization_id: 'school-b',
          publication_state: 'draft',
          publication_version_no: 0,
        },
      }),
    );
  });

  it('r123-000429 requires active course membership for a classless course assignment', async () => {
    const prisma: any = {
      lms_assignments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assignment-1',
          class_id: null,
          course_id: 'course-1',
          course_offering_id: null,
          due_date: null,
          is_published: true,
          allow_late_submission: false,
        }),
      },
      student_course_enrollments: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      course_offerings: { findFirst: jest.fn() },
    };

    await expect(
      assertLmsSubmitAllowed(prisma, {
        assignmentId: 'assignment-1',
        tenantId: 'tenant-1',
        studentId: 'student-1',
        now: NOW,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('r123-000430 admits only a teacher assigned to the target class and subject', async () => {
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'class-b',
          organization_id: 'school-b',
        }),
      },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'subject-b',
          departments: { organization_id: 'school-b' },
        }),
      },
      courses: { findFirst: jest.fn() },
      course_offerings: { findFirst: jest.fn() },
      user_roles: { findMany: jest.fn().mockResolvedValue(TEACHER_B) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      // FR-002: the teaching-assignment lookup reads the tenant-local day
      // (startOfTenantLocalDay -> tenants.timezone), so the mock must stub it.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
      lms_assignments: {
        create: jest
          .fn()
          .mockResolvedValue(
            assignmentRow({ created_by: 'teacher-b', is_published: true }),
          ),
      },
    };
    const service = new LmsAssignmentsService(prisma);
    const dto = {
      title: 'Work',
      description: 'x',
      class_id: 'class-b',
      subject_id: 'subject-b',
    };

    await expect(
      service.create('teacher-b', dto, TEACHER_B),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();

    prisma.class_subjects.findMany.mockResolvedValue([
      {
        class_section_id: 'class-b-section',
        subject_id: 'subject-b',
        class_sections: {
          id: 'class-b-section',
          class_id: 'class-b',
          name: 'B',
          class_teacher_id: null,
          grade_levels: null,
          programs: null,
          classes: {
            organization_id: 'school-b',
            class_teacher_id: null,
          },
          _count: { student_enrollments: 0 },
        },
        subjects: {
          id: 'subject-b',
          name: 'Subject B',
          code: 'SUB-B',
          category: null,
        },
      },
    ]);
    await expect(
      service.create('teacher-b', dto, TEACHER_B),
    ).resolves.toMatchObject({ id: 'assignment-1' });
  });

  it('r123-000431 exposes material lifecycle routes to tertiary authors while retaining ownership', async () => {
    for (const method of [
      LmsMaterialsWriteController.prototype.editDraft,
      LmsMaterialsWriteController.prototype.getDownloadUrl,
      LmsMaterialsController.prototype.deleteMaterial,
      LmsMaterialsController.prototype.deleteMaterialFile,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, method)).toContain('lecturer');
    }

    const prisma: any = {
      course_materials: {
        findFirst: jest
          .fn()
          .mockResolvedValue(materialRow({ uploaded_by: 'lecturer-b' })),
      },
    };
    await expect(
      authorizeLmsMaterialTarget(prisma, {
        materialId: 'material-1',
        tenantId: 'tenant-1',
        userId: 'lecturer-b',
        authorizedRoleRows: [{ role: 'lecturer', organization_id: 'school-b' }],
        requireOwner: true,
      }),
    ).resolves.toMatchObject({ id: 'material-1' });

    await expect(
      authorizeLmsMaterialTarget(prisma, {
        materialId: 'material-1',
        tenantId: 'tenant-1',
        userId: 'other-lecturer',
        authorizedRoleRows: [{ role: 'lecturer', organization_id: 'school-b' }],
        requireOwner: true,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('BPB-LMS-CONTENT D3 server primitives', () => {
  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', () => {
    const chain = readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith('.sql'))
      .map((name) => ({
        name,
        sql: readFileSync(join(MIGRATIONS_DIR, name), 'utf8'),
      }));
    expect(admitLmsMigrations(chain).admitted).toBe(true);
    const draft = admitLmsMigrations([
      ...chain,
      {
        name: '20261110999999_draft.sql',
        sql: 'CREATE TABLE public.lms_marks (id uuid PRIMARY KEY, answer_key text, moderation_evidence text, created_at timestamptz, updated_at timestamptz);',
      },
    ]);
    expect(draft.admitted).toBe(false);
    expect(
      draft.findings.find((f) => f.table === 'lms_marks')?.missing,
    ).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'scope:organization_id',
        'rls',
        'policy',
        'provenance',
        'partition:lms_answer_key_partitions',
        'partition:lms_moderation_partitions',
      ]),
    );
  });
});
