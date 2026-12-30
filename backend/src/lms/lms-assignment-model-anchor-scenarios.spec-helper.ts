import { Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import type {
  LmsAssignmentModelAttemptDto,
  LmsAssignmentModelSubmitDto,
  LmsAssignmentModelWithdrawDto,
} from './dto/lms-assignment-model.dto';
import { LmsAssignmentsService } from './lms-assignments.service';
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsAttemptLifecycleService } from './lms-attempt-lifecycle.service';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';
import { LmsAssignmentAuditService } from './lms-assignment-audit.service';
import { LmsLatenessConsequenceService } from './lms-lateness-consequence.service';
import { currentCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import {
  assertLmsFileAttachable,
  assertLmsFileReservation,
  nextLmsFileObjectState,
} from './lms-assignment-file-reservation.helper';
import type { LmsSubmitView } from './lms-attempt-view.helper';
import { committedSubmitView } from './lms-attempt-commit.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import {
  buildFakePrisma,
  FakeTable,
  seedPublishedAssignment,
} from './lms-model-fake-prisma.spec-helper';
import { AssignmentFileUploadsService } from '../assignments/assignment-file-uploads.service';
import { AssignmentSubmissionsService } from '../assignments/assignment-submissions.service';

/**
 * BPB-LMS-ASSIGNMENT-MODEL Test Coverage Map scenarios (feature 65). Each function drives
 * the real services over the in-memory model tables and asserts every sentence of one
 * Gherkin scenario family; the anchor tests at D2..D5 call them, optionally through a
 * controller port, and add their own layer assertions. A spec helper, never a test file.
 */
export const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
export const TEACHER_X = [{ role: 'teacher', organization_id: 'school-x' }];
export const intentId = (group: number, n: number) =>
  `00000000-0000-4000-${String(group).padStart(4, '0')}-${String(n).padStart(12, '0')}`;
const DUE = new Date('2026-11-20T11:00:00Z');

const useClock = () =>
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });

/** A valid publication body; due 14:00 Nairobi = 11:00Z. */
export const VALID_POLICY = {
  base_version: 1,
  max_score: '100',
  score_unit: 'points',
  score_precision: 2,
  due_local: '2026-11-20T14:00',
  submission_format: 'text_entry',
  text_max_chars: 5000,
  attempts_allowed: 2,
  accommodation_rule_ref: 'a0000000-0000-4000-8000-0000000acc01',
  extension_rule_ref: 'ext-v1',
  lateness_rule_ref: 'none',
  correction_rule_ref: 'corr-v1',
  appeal_rule_ref: 'appeal-v1',
};

export const FILE_POLICY = {
  allowed_categories: ['pdf'],
  max_files: 1,
  max_bytes: 1024 * 1024,
  accessibility_text_required: false,
  transfer_mode: 'reserved_upload',
};

/** Staff side: a draft assignment in school X, an admin creator, publish and extend. */
export function staffWorld(opts: { filesEnabled?: boolean } = {}) {
  const { prisma, tables } = buildFakePrisma();
  staffedAt(prisma, 'school-x');
  const classes = new FakeTable('classes');
  const subjects = new FakeTable('subjects');
  classes.rows.push({
    id: 'cl1',
    tenant_id: 'tenant-1',
    organization_id: 'school-x',
  });
  subjects.rows.push({
    id: 's1',
    tenant_id: 'tenant-1',
    departments: { organization_id: 'school-x' },
  });
  prisma.classes = classes;
  prisma.subjects = subjects;
  tables.profiles.rows.push({ id: 'u-teacher', tenant_id: 'tenant-1' });
  tables.user_roles.rows.push({
    user_id: 'u-teacher',
    tenant_id: 'tenant-1',
    role: 'admin',
    organization_id: null,
  });
  const profile = { filePurposesEnabled: opts.filesEnabled ?? false };
  const addDraft = async (id: string, over: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = {
      id,
      tenant_id: 'tenant-1',
      organization_id: 'school-x',
      anchor_kind: 'class_subject',
      class_id: 'cl1',
      subject_id: 's1',
      course_offering_id: null,
      course_id: null,
      lifecycle_state: 'draft',
      policy_version: null,
      assignment_version: 1,
      created_by: 'u-teacher',
      submission_format: null,
      title: 'HW',
      description: 'd',
      instructions: null,
      max_score: null,
      due_date: null,
      allow_late_submission: false,
      late_penalty_percent: null,
      is_published: false,
      created_at: new Date('2026-11-01T00:00:00Z'),
      updated_at: new Date('2026-11-01T00:00:00Z'),
      ...over,
    };
    row.creator_assignment_version = await currentCreatorAssignmentVersion(
      prisma as never,
      'tenant-1',
      row as never,
    );
    tables.lms_assignments.rows.push(row);
    return row;
  };
  return Promise.resolve({
    prisma,
    tables,
    profile,
    addDraft,
    publish: new LmsAssignmentPublishService(prisma as never, profile),
    extension: new LmsAssignmentExtensionService(prisma as never, profile),
    assignments: new LmsAssignmentsService(prisma as never),
  });
}

export const publishBody = (n: number, extra: Record<string, unknown> = {}) =>
  ({ intent_id: intentId(635, n), ...VALID_POLICY, ...extra }) as never;

/** The learner operations an anchor drives; a controller spec supplies its own port. */
export interface LmsLearnerPort {
  createDraft(
    u: string,
    a: string,
    body: LmsAssignmentModelAttemptDto,
    key: string,
  ): Promise<LmsSubmitView>;
  submit(
    u: string,
    a: string,
    body: LmsAssignmentModelSubmitDto,
    key: string,
  ): Promise<LmsSubmitView>;
  withdraw(
    u: string,
    a: string,
    attemptId: string,
    body: LmsAssignmentModelWithdrawDto,
    key: string,
  ): Promise<LmsSubmitView>;
}

export interface LmsLearnerServices {
  submit: LmsAttemptSubmitService;
  lifecycle: LmsAttemptLifecycleService;
  withdraw: LmsAttemptWithdrawService;
}

export type LmsLearnerPortFactory = (s: LmsLearnerServices) => LmsLearnerPort;

const directPort: LmsLearnerPortFactory = (s) => ({
  createDraft: (u, a, b, k) => s.lifecycle.createDraft(u, a, b, k),
  submit: (u, a, b, k) => s.submit.submit(u, a, b, k).then(committedSubmitView),
  withdraw: (u, a, id, b, k) => s.withdraw.withdraw(u, a, id, b, k),
});

/** Learner side: one published class-subject assignment and one enrolled learner. */
export function learnerWorld(
  policy: Record<string, unknown> = {},
  opts: { filesEnabled?: boolean; port?: LmsLearnerPortFactory } = {},
) {
  const { prisma, tables } = buildFakePrisma();
  staffedAt(prisma, 'school-x');
  seedPublishedAssignment(tables, policy);
  const profile = { filePurposesEnabled: opts.filesEnabled ?? false };
  const services: LmsLearnerServices = {
    submit: new LmsAttemptSubmitService(prisma as never, profile),
    lifecycle: new LmsAttemptLifecycleService(prisma as never, profile),
    withdraw: new LmsAttemptWithdrawService(prisma as never),
  };
  return {
    prisma,
    tables,
    services,
    learner: (opts.port ?? directPort)(services),
    audit: new LmsAssignmentAuditService(prisma as never),
    consequence: new LmsLatenessConsequenceService(prisma as never),
  };
}

/** The typed code of a refusal, or the class name of an untyped one. */
const codeOf = async (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e: unknown) =>
      typeof e === 'object' && e !== null
        ? (('code' in e ? e.code : undefined) ?? e.constructor.name)
        : undefined,
  );

/** The DomainException a refused call raises; anything else fails the scenario. */
const refusalOf = (p: Promise<unknown>): Promise<DomainException> =>
  p.then(
    () => {
      throw new Error('expected a DomainException refusal');
    },
    (e: unknown) => {
      if (e instanceof DomainException) return e;
      throw e;
    },
  );

/** What a call throws synchronously (undefined when it does not throw). */
const thrown = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return undefined;
};

/** FR rows: a policy refusal lists every failing input with its reason. */
const failingInputs = (e: DomainException) =>
  e.details?.failing_inputs as Array<{ input: string; reason: string }>;

// ---------------------------------------------------------------- 0634
export type LmsCreatePort = (
  service: LmsAssignmentsService,
  dto: Record<string, unknown>,
  rows: Array<{ role: string; organization_id: string | null }>,
) => Promise<unknown>;

/**
 * BP-BLUEPRINT-0634-AC-001: a cross-school or double anchor is refused with a typed error,
 * no row, and an opaque-id log line; one valid anchor stores a non-active draft with the
 * creator's staff-assignment version bound.
 */
export async function scenario0634(
  create: LmsCreatePort = (s, dto, rows) => s.create('u1', dto as never, rows),
) {
  const warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  try {
    const D = new Date('2026-11-01T00:00:00Z');
    const prisma = staffedAt(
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
        // Given I teach class 7A in school X ...
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'cl-7a', organization_id: 'school-x' }),
        },
        // ... and subject "Physics" belongs to school Y of the same tenant.
        subjects: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'sub-physics',
            departments: { organization_id: 'school-y' },
          }),
        },
        lms_assignments: {
          create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({
              id: 'asg-new',
              created_at: D,
              updated_at: D,
              is_published: false,
              allow_late_submission: false,
              late_penalty_percent: null,
              assignment_version: 1,
              policy_version: null,
              ...data,
            }),
          ),
        },
      },
      'school-x',
    );
    const service = new LmsAssignmentsService(prisma as never);
    const body = {
      title: 'Forces homework',
      description: 'Private note about Amina',
    };
    const attempt = (dto: Record<string, unknown>, rows = TEACHER_X) =>
      refusalOf(create(service, { ...body, ...dto }, rows));

    // When I create an assignment with class 7A and subject "Physics".
    const crossSchool = await attempt({
      class_id: 'cl-7a',
      subject_id: 'sub-physics',
    });
    // Then the API refuses with a typed anchor error and no assignment row is created.
    expect(crossSchool).toMatchObject({
      code: 'ASSIGNMENT_ANCHOR_INVALID',
      details: { reason: 'cross_school' },
    });
    expect(crossSchool.getStatus()).toBe(400);
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();

    // And the same refusal applies to no anchor, or both an offering and a class+subject.
    for (const [dto, reason] of [
      [{}, 'no_anchor'],
      [
        {
          course_offering_id: 'co1',
          class_id: 'cl-7a',
          subject_id: 'sub-physics',
        },
        'both_anchors',
      ],
    ] as Array<[Record<string, unknown>, string]>) {
      const error = await attempt(dto);
      expect(error).toMatchObject({
        code: 'ASSIGNMENT_ANCHOR_INVALID',
        details: { reason },
      });
      expect(error.getStatus()).toBe(400);
    }
    expect(prisma.lms_assignments.create).not.toHaveBeenCalled();

    // And each denial is logged with opaque identifiers only and no protected payload.
    const lines = warn.mock.calls
      .map((call) => String(call[0]))
      .filter((line) => line.includes('assignment_anchor_invalid'));
    expect(lines).toHaveLength(3);
    for (const line of lines) {
      const logged: unknown = JSON.parse(line);
      if (typeof logged !== 'object' || logged === null)
        throw new Error('the denial log line is not a JSON object');
      expect(Object.keys(logged).sort()).toEqual([
        'reason',
        'signal',
        'tenant_id',
      ]);
      expect(logged).toHaveProperty('tenant_id', 't1');
      expect(line).not.toMatch(/Forces|Amina|homework|cl-7a|sub-physics/);
    }

    // Continued: class 7A and "Mathematics" both belong to my leaf school and my staff
    // assignment covers them -> a non-active draft with that single anchor and my
    // staff-assignment version bound.
    prisma.subjects.findFirst.mockResolvedValue({
      id: 'sub-maths',
      departments: { organization_id: 'school-x' },
    });
    prisma.class_subjects.findMany.mockResolvedValue([
      { id: 'cs-7a-maths', updated_at: D, effective_to: null },
    ]);
    const created = await create(
      service,
      { ...body, class_id: 'cl-7a', subject_id: 'sub-maths' },
      ADMIN_ROWS,
    );
    const data = prisma.lms_assignments.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'school-x',
      anchor_kind: 'class_subject',
      class_id: 'cl-7a',
      subject_id: 'sub-maths',
      course_id: null,
      course_offering_id: null,
      lifecycle_state: 'draft',
    });
    expect(data.creator_assignment_version).toMatch(/^staff:[0-9a-f]{32}$/);
    expect(created).toMatchObject({
      lifecycle_state: 'draft',
      is_published: false,
      anchor_kind: 'class_subject',
    });
  } finally {
    warn.mockRestore();
  }
}

// ---------------------------------------------------------------- 0635
/**
 * BP-BLUEPRINT-0635-AC-001: a published policy is never edited in place; a change is a
 * reasoned superseding version; no mutable penalty exists; an invalid draft is refused
 * with every failing input, and a valid one binds its assessment-plan component.
 */
export async function scenario0635() {
  const w = await staffWorld();
  await w.addDraft('asg-d');
  const component = '00000000-0000-4000-a000-000000000635';
  w.tables.assessment_definition_versions.rows.push({
    id: component,
    tenant_id: 'tenant-1',
    organization_id: 'school-x',
    unit: 'marks',
    weight: new Prisma.Decimal('25'),
  });
  // Given an assignment published with due window D1 bound to plan component P1.
  const published = await w.publish.publish(
    'u-teacher',
    'asg-d',
    publishBody(1, {
      score_unit: 'marks',
      component_ref: component,
      component_weight: '25',
    }),
    ADMIN_ROWS,
  );
  expect(published.policy).toMatchObject({
    version: 1,
    kind: 'publish',
    due_local: '2026-11-20T14:00',
    component_ref: component,
    component_weight: '25',
  });
  const original = { ...w.tables.lms_assignment_policy_versions.rows[0] };

  // When an authorized teacher tries to edit the due window or the plan binding in place.
  const edit = await refusalOf(
    w.assignments.update(
      'u-teacher',
      'asg-d',
      { due_date: '2026-11-27T11:00:00Z', base_version: 2 },
      ADMIN_ROWS,
    ),
  );
  expect(edit).toMatchObject({ code: 'ASSIGNMENT_PUBLISHED_IMMUTABLE' });
  const republish = await refusalOf(
    w.publish.publish(
      'u-teacher',
      'asg-d',
      publishBody(2, { base_version: 2, due_local: '2026-11-27T14:00' }),
      ADMIN_ROWS,
    ),
  );
  expect(republish).toMatchObject({ code: 'ASSIGNMENT_PUBLISHED_IMMUTABLE' });

  // Then the original policy remains retrievable and unchanged.
  expect(w.tables.lms_assignment_policy_versions.rows).toEqual([original]);
  await expect(
    w.tables.lms_assignment_policy_versions.updateMany({
      where: {},
      data: { due_instant: new Date() },
    }),
  ).rejects.toThrow('lms.append_only');

  // And a change needs a reasoned superseding record with actor, authority, base version
  // and time.
  const extend = (n: number, extra: Record<string, unknown>) =>
    w.extension.extend(
      'u-teacher',
      'asg-d',
      {
        intent_id: intentId(635, n),
        base_version: 2,
        kind: 'extension',
        due_local: '2026-11-22T14:00',
        ...extra,
      } as never,
      ADMIN_ROWS,
    );
  expect(await codeOf(extend(3, { reason: '  ' }))).toBe(
    'ASSIGNMENT_POLICY_INVALID',
  );
  const superseding = await extend(4, {
    reason: 'power outage on the due day',
  });
  expect(superseding.policy).toMatchObject({
    version: 2,
    kind: 'extension',
    supersedes_version: 1,
    reason: 'power outage on the due day',
    due_local: '2026-11-22T14:00',
  });
  expect(w.tables.lms_assignment_policy_versions.rows[0]).toEqual(original);
  const transition = w.tables.lms_assignment_transitions.rows.find(
    (t) => t.kind === 'extension',
  );
  expect(transition).toMatchObject({
    base_version: 2,
    to_policy_version: 2,
    actor_id: 'u-teacher',
    authority: 'lms.assignment.extend',
    reason: 'power outage on the due day',
  });
  expect(transition?.created_at).toBeInstanceOf(Date);

  // And no mutable late-penalty or percentage field is read or written.
  for (const row of [
    ...w.tables.lms_assignment_policy_versions.rows,
    ...w.tables.lms_assignment_transitions.rows,
  ]) {
    expect(Object.keys(row).join()).not.toMatch(/penalt|percent/);
  }
  for (const call of w.tables.lms_assignments.updateMany.mock.calls) {
    expect(call[0].data).not.toHaveProperty('late_penalty_percent');
    expect(call[0].data).not.toHaveProperty('allow_late_submission');
  }

  // Continued: an invalid draft policy is refused with the list of failing inputs.
  await w.addDraft('asg-bad');
  const invalid = await refusalOf(
    w.publish.publish(
      'u-teacher',
      'asg-bad',
      publishBody(5, {
        max_score: '0',
        component_ref: component,
        component_weight: '30',
        accommodation_rule_ref: undefined,
        extension_rule_ref: undefined,
        lateness_rule_ref: undefined,
        correction_rule_ref: undefined,
        appeal_rule_ref: undefined,
      }),
      ADMIN_ROWS,
    ),
  );
  expect(invalid).toMatchObject({ code: 'ASSIGNMENT_POLICY_INVALID' });
  expect(invalid.getStatus()).toBe(422);
  const failing = failingInputs(invalid).map((f) => f.input);
  for (const input of [
    'max_score',
    'score_unit',
    'component_weight',
    'accommodation_rule_ref',
    'extension_rule_ref',
    'lateness_rule_ref',
    'correction_rule_ref',
    'appeal_rule_ref',
  ]) {
    expect(failing).toContain(input);
  }
  expect(
    w.tables.lms_assignment_policy_versions.rows.filter(
      (r) => r.assignment_id === 'asg-bad',
    ),
  ).toHaveLength(0);
  // And a valid draft binds the immutable plan component on publication.
  expect(original).toMatchObject({
    component_ref: component,
    tz_name: 'Africa/Nairobi',
  });
  expect(String(original.component_weight)).toBe('25');
}

// ---------------------------------------------------------------- 0636
export type LmsFileUploadPort = (
  service: AssignmentFileUploadsService,
  role: string,
  file: {
    originalname: string;
    mimetype: string;
    buffer: Buffer;
    size: number;
  },
) => Promise<unknown>;

/**
 * BP-BLUEPRINT-0636-AC-001: in a test profile a renamed executable or an oversized file
 * is refused by reservation, scan and category policy whatever the role; a stale creator
 * or a wrong payload type cannot publish; with the shipped profile no file route answers.
 */
export async function scenario0636(
  learnerPort?: LmsLearnerPortFactory,
  upload: LmsFileUploadPort = (s, role, file) =>
    s.uploadSubmissionFile('u-student', 'sub-1', file, [role]),
) {
  const enabled = { filePurposesEnabled: true };
  // Given an assignment allows the file format and a staff creator with a current version,
  // and file purposes are enabled in a test profile only.
  const w = await staffWorld({ filesEnabled: true });
  await w.addDraft('asg-file');
  const published = await w.publish.publish(
    'u-teacher',
    'asg-file',
    publishBody(1, {
      submission_format: 'file_upload',
      text_max_chars: undefined,
      file_policy: FILE_POLICY,
    }),
    ADMIN_ROWS,
  );
  expect(published.policy).toMatchObject({
    submission_format: 'file_upload',
    file_policy: FILE_POLICY,
  });

  // When a learner reserves an executable renamed to .pdf, or one above the byte limit.
  const uploadsPrisma = {
    profiles: { findUnique: jest.fn() },
    submission_files: { create: jest.fn(), count: jest.fn() },
    assignment_files: { create: jest.fn(), count: jest.fn() },
  };
  const put = jest.fn();
  const supabase = {
    getClient: () => ({
      storage: {
        from: () => ({
          upload: put,
          getPublicUrl: jest.fn(),
          remove: jest.fn(),
        }),
      },
    }),
  };
  const uploads = new AssignmentFileUploadsService(
    uploadsPrisma as never,
    supabase as never,
    enabled,
  );
  const mz = Buffer.concat([
    Buffer.from([0x4d, 0x5a, 0x90, 0x00]),
    Buffer.alloc(60),
  ]);
  const pdf = Buffer.from('%PDF-1.7 essay');
  const renamed = {
    originalname: 'homework.pdf',
    mimetype: 'application/pdf',
    buffer: mz,
    size: mz.length,
  };
  const oversized = { ...renamed, buffer: pdf, size: 60 * 1024 * 1024 };
  // Then reservation, scan and category policy refuse it and the role grants no exception.
  for (const role of ['admin', 'teacher', 'student']) {
    expect(await codeOf(upload(uploads, role, renamed))).toBe(
      'FILE.TYPE_NOT_ALLOWED',
    );
    expect(await codeOf(upload(uploads, role, oversized))).toBe(
      'BadRequestException',
    );
  }
  expect(put).not.toHaveBeenCalled();
  expect(uploadsPrisma.submission_files.create).not.toHaveBeenCalled();
  const reserve = (over: Record<string, unknown>) => () =>
    assertLmsFileReservation(enabled, FILE_POLICY, {
      declared_name: 'homework.pdf',
      declared_mime: 'application/pdf',
      byte_size: 2048,
      leading_bytes: Uint8Array.from(pdf),
      accepted_count: 0,
      transfer_mode: 'reserved_upload',
      uploader: { role: 'admin', title: 'Principal' },
      ...over,
    });
  expect(reserve({})).not.toThrow();
  const refused = (over: Record<string, unknown>, code: string) =>
    expect(thrown(reserve(over))).toMatchObject({ code });
  refused({ byte_size: 1024 * 1024 + 1 }, 'FILE.SIZE_EXCEEDED');
  refused({ leading_bytes: Uint8Array.from(mz) }, 'FILE.TYPE_NOT_ALLOWED');
  refused({ accepted_count: 1 }, 'FILE.COUNT_EXCEEDED');
  refused({ transfer_mode: 'direct_put' }, 'FILE.TRANSFER_MODE_NOT_ALLOWED');
  refused(
    {
      declared_name: 'photo.png',
      declared_mime: 'image/png',
      leading_bytes: Uint8Array.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]),
    },
    'FILE.TYPE_NOT_ALLOWED',
  );
  expect(
    thrown(() =>
      assertLmsFileReservation(
        enabled,
        { ...FILE_POLICY, accessibility_text_required: true },
        {
          declared_name: 'homework.pdf',
          declared_mime: 'application/pdf',
          byte_size: 2048,
          leading_bytes: Uint8Array.from(pdf),
          accepted_count: 0,
          transfer_mode: 'reserved_upload',
        },
      ),
    ),
  ).toMatchObject({ code: 'FILE.ACCESSIBILITY_TEXT_REQUIRED' });
  // The separate acceptance step: a scan failure is terminal and never attachable.
  const failedScan = nextLmsFileObjectState('transferred', 'scan_failed');
  expect(thrown(() => assertLmsFileAttachable(failedScan))).toMatchObject({
    code: 'LMS.ASSIGNMENT.FILE_NOT_USABLE',
  });

  // And a creator whose staff assignment went stale cannot publish the assignment.
  await w.addDraft('asg-stale');
  w.tables.user_roles.rows.length = 0;
  expect(
    await codeOf(
      w.publish.publish(
        'u-teacher',
        'asg-stale',
        publishBody(2, {
          submission_format: 'file_upload',
          text_max_chars: undefined,
          file_policy: FILE_POLICY,
        }),
        ADMIN_ROWS,
      ),
    ),
  ).toBe('ASSIGNMENT_CREATOR_STALE');
  expect(
    w.tables.lms_assignments.rows.find((r) => r.id === 'asg-stale')
      ?.lifecycle_state,
  ).toBe('draft');

  // Continued: a wrong payload type bound to each enabled format, or a stale creator, is
  // refused before any version is published and the draft is retained.
  const v = await staffWorld({ filesEnabled: true });
  const wrong: Array<[string, Record<string, unknown>, string, string]> = [
    [
      'text_entry',
      { file_policy: FILE_POLICY },
      'file_policy',
      'wrong_for_format',
    ],
    ['external_link', {}, 'text_max_chars', 'wrong_for_format'],
    [
      'online_quiz',
      { text_max_chars: undefined },
      'submission_format',
      'quiz_reference_unavailable',
    ],
    [
      'file_upload',
      { file_policy: FILE_POLICY },
      'text_max_chars',
      'wrong_for_format',
    ],
  ];
  for (const [i, [format, extra, input, reason]] of wrong.entries()) {
    const id = `asg-fmt-${i}`;
    await v.addDraft(id);
    const error = await refusalOf(
      v.publish.publish(
        'u-teacher',
        id,
        publishBody(10 + i, { submission_format: format, ...extra }),
        ADMIN_ROWS,
      ),
    );
    expect(error).toMatchObject({ code: 'ASSIGNMENT_POLICY_INVALID' });
    expect(failingInputs(error)).toContainEqual({ input, reason });
    expect(
      v.tables.lms_assignments.rows.find((r) => r.id === id)?.lifecycle_state,
    ).toBe('draft');
  }
  expect(v.tables.lms_assignment_policy_versions.rows).toHaveLength(0);

  // Continued: with the shipped profile (no BP-FILE-* row) every file reservation or attach
  // route answers the disabled-operation denial and no object, row or capability exists.
  const shipped = new AssignmentFileUploadsService(
    uploadsPrisma as never,
    supabase as never,
  );
  const valid = { ...renamed, buffer: pdf, size: pdf.length };
  for (const call of [
    () =>
      shipped.uploadSubmissionFile('u-student', 'sub-1', valid, ['student']),
    () =>
      shipped.uploadAssignmentFile('u-teacher', 'asg-file', valid, ['admin']),
  ]) {
    expect(await codeOf(call())).toBe('RELEASE.OPERATION.DISABLED');
  }
  expect(uploadsPrisma.profiles.findUnique).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
  const filePolicyRow = {
    submission_format: 'file_upload',
    file_policy: FILE_POLICY,
  };
  const off = learnerWorld(filePolicyRow, { port: learnerPort });
  expect(
    await codeOf(
      off.learner.submit(
        'u-student',
        'asg-1',
        { intent_id: intentId(636, 1), file_id: intentId(636, 99) },
        'idem-636-1',
      ),
    ),
  ).toBe('RELEASE.OPERATION.DISABLED');
  expect(off.tables.lms_assignment_attempts.rows).toHaveLength(0);
  // In the test profile, an object that has not passed acceptance cannot be attached.
  const on = learnerWorld(filePolicyRow, {
    filesEnabled: true,
    port: learnerPort,
  });
  expect(
    await codeOf(
      on.learner.submit(
        'u-student',
        'asg-1',
        { intent_id: intentId(636, 2), file_id: intentId(636, 99) },
        'idem-636-2',
      ),
    ),
    // feature-64 FR-005 L67 / API table L167 and BLUEPRINT L526: attaching a non-USABLE file at submit is LMS.ASSIGNMENT.FILE_NOT_USABLE; FILE.NOT_ACCEPTED stays on the upload-object boundary.
  ).toBe('LMS.ASSIGNMENT.FILE_NOT_USABLE');
  expect(on.tables.lms_assignment_attempts.rows).toHaveLength(0);
  expect(on.tables.lms_submission_receipts.rows).toHaveLength(0);
}

// ---------------------------------------------------------------- 0637
/**
 * BP-BLUEPRINT-0637-AC-001: a lost-response retry with the same idempotency key returns
 * the first receipt unchanged and creates nothing; an attempt starts as a draft; withdraw
 * and supersede each add a version with actor and reason; grading never moves the
 * submission lifecycle.
 */
export async function scenario0637(port?: LmsLearnerPortFactory) {
  useClock();
  try {
    const w = learnerWorld({ attempts_allowed: 2 }, { port });
    // Given a learner with a current audience relationship ... the attempt starts as a draft.
    jest.setSystemTime(new Date('2026-11-20T10:00:00Z'));
    const draft = await w.learner.createDraft(
      'u-student',
      'asg-1',
      { intent_id: intentId(637, 1), text: 'first thoughts' },
      'idem-637-1',
    );
    expect(draft.attempt.state).toBe('draft');
    expect(draft.receipt).toBeNull();
    // ... has submitted attempt A1 and the first receipt R1 was issued.
    jest.setSystemTime(new Date('2026-11-20T10:30:00Z'));
    const submitBody = {
      intent_id: intentId(637, 2),
      attempt_id: draft.attempt.id,
      text: 'answer one',
      client_captured_at: '2026-11-20T07:15:00Z',
    };
    const r1 = await w.learner.submit(
      'u-student',
      'asg-1',
      submitBody,
      'idem-637-2',
    );
    expect(r1.receipt).toMatchObject({
      received_at: '2026-11-20T10:30:00.000Z',
      local_value: '2026-11-20T13:30:00',
      client_captured_at: '2026-11-20T07:15:00.000Z',
    });
    // When the client lost the response and retries with the same key at a later time.
    jest.setSystemTime(new Date('2026-11-20T12:45:00Z'));
    const retry = await w.learner.submit(
      'u-student',
      'asg-1',
      submitBody,
      'idem-637-2',
    );
    // Then no second attempt is created and R1 is returned unchanged.
    expect(retry.receipt).toEqual(r1.receipt);
    expect(retry.attempt.id).toBe(r1.attempt.id);
    expect(w.tables.lms_assignment_attempts.rows).toHaveLength(1);
    expect(w.tables.lms_submission_receipts.rows).toHaveLength(1);

    // And supersede and withdraw each add a version with actor and reason.
    const a2 = await w.learner.submit(
      'u-student',
      'asg-1',
      { intent_id: intentId(637, 3), text: 'answer two' },
      'idem-637-3',
    );
    await w.learner.withdraw(
      'u-student',
      'asg-1',
      a2.attempt.id,
      { intent_id: intentId(637, 4), reason: 'submitted the wrong draft' },
      'idem-637-4',
    );
    const versions = w.tables.lms_attempt_versions.rows;
    const superseded = versions.find(
      (v) => v.attempt_id === r1.attempt.id && v.state === 'superseded',
    );
    const withdrawn = versions.find(
      (v) => v.attempt_id === a2.attempt.id && v.state === 'withdrawn',
    );
    expect(superseded).toMatchObject({
      actor_id: 'u-student',
      reason: 'superseded_by_a_newer_attempt',
    });
    expect(withdrawn).toMatchObject({
      actor_id: 'u-student',
      reason: 'submitted the wrong draft',
    });
    // Every earlier version is still present: versions are added, never rewritten.
    expect(
      versions
        .filter((v) => v.attempt_id === r1.attempt.id)
        .map((v) => v.state),
    ).toEqual(['draft', 'submitted', 'superseded']);

    // And marking the work graded or returned does not change the submission lifecycle.
    const before = w.tables.lms_assignment_attempts.rows.map((r) => r.state);
    const grading = new AssignmentSubmissionsService(
      {
        assignment_submissions: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'legacy-row',
            lms_assignments: {
              anchor_kind: 'class_subject',
              created_by: 'u-teacher',
            },
          }),
        },
      } as never,
      {} as never,
    );
    for (const call of [
      () =>
        grading.grade(
          'legacy-row',
          'tenant-1',
          { score: 90 } as never,
          'u-teacher',
        ),
      () =>
        grading.returnToStudent(
          'legacy-row',
          'tenant-1',
          {} as never,
          'u-teacher',
        ),
    ]) {
      expect(await codeOf(call())).toBe('SUBMISSION_RESULT_COLUMNS_FORBIDDEN');
    }
    expect(w.tables.lms_assignment_attempts.rows.map((r) => r.state)).toEqual(
      before,
    );
    for (const table of [
      w.tables.lms_assignment_attempts,
      w.tables.lms_attempt_versions,
      w.tables.lms_submission_receipts,
    ]) {
      for (const row of table.rows) {
        expect(Object.keys(row).join()).not.toMatch(
          /score|grade|graded|returned/,
        );
      }
    }
  } finally {
    jest.useRealTimers();
  }
}

// ---------------------------------------------------------------- 0639
export type LmsGradePort = (
  service: AssignmentSubmissionsService,
  score: number,
) => Promise<unknown>;

/**
 * BP-BLUEPRINT-0639-AC-001: a late submission keeps its lateness as a fact bound to the
 * receipt, deadline and extension versions; a penalized score is never written onto the
 * submission; a penalty exists only as a separate authorized consequence record.
 */
export async function scenario0639(
  grade: LmsGradePort = (s, score) =>
    s.grade('legacy-row', 'tenant-1', { score } as never, 'u-teacher'),
) {
  useClock();
  try {
    // Given a submission arrived 40 minutes after the due instant, extension unchanged.
    jest.setSystemTime(new Date(+DUE + 40 * 60_000));
    const w = learnerWorld();
    const out = await w.learner.submit(
      'u-student',
      'asg-1',
      { intent_id: intentId(639, 1), text: 'late answer' },
      'idem-639-1',
    );
    expect(out.lateness).toMatchObject({
      is_late: true,
      late_by_seconds: 2400,
      policy_version: 1,
      extension_version: 1,
      deadline_instant: DUE.toISOString(),
    });
    const fact = { ...w.tables.lms_lateness_facts.rows[0] };

    // When a teacher or script tries to write a penalized score into the submission.
    const legacyPrisma = {
      assignment_submissions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'legacy-row',
          lms_assignments: {
            anchor_kind: 'class_subject',
            created_by: 'u-teacher',
            class_id: 'cl1',
            subject_id: 's1',
            max_score: null,
          },
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const legacy = new AssignmentSubmissionsService(
      legacyPrisma as never,
      {} as never,
    );
    // Then the request is refused ...
    expect(await codeOf(grade(legacy, 85))).toBe(
      'SUBMISSION_RESULT_COLUMNS_FORBIDDEN',
    );
    expect(legacyPrisma.assignment_submissions.update).not.toHaveBeenCalled();
    expect(
      legacyPrisma.assignment_submissions.updateMany,
    ).not.toHaveBeenCalled();
    await expect(
      w.tables.lms_attempt_versions.updateMany({
        where: {},
        data: { text_content: 'penalized 75' },
      }),
    ).rejects.toThrow('lms.append_only');
    // ... and the lateness fact (receipt, deadline, extension versions) is retained as a fact.
    expect(w.tables.lms_lateness_facts.rows).toEqual([fact]);
    expect(fact).toMatchObject({
      receipt_id: w.tables.lms_submission_receipts.rows[0].id,
      deadline_instant: DUE,
      policy_version: 1,
      extension_version: 1,
    });
    expect(Object.keys(fact).join()).not.toMatch(/score|penalt|percent|deduct/);

    // And a penalty exists only as a separate authorized consequence record.
    const decided = await w.consequence.decide(
      'u-teacher',
      'asg-1',
      String(fact.id),
      {
        intent_id: intentId(639, 2),
        decision: 'deduction',
        deduction_points: '5',
        reason: 'school late-work rule LB-07',
      } as never,
      ADMIN_ROWS,
    );
    expect(decided).toMatchObject({
      lateness_fact_id: fact.id,
      decision: 'deduction',
      deduction_points: '5',
    });
    expect(w.tables.lms_lateness_consequences.rows[0]).toMatchObject({
      decided_by: 'u-teacher',
      authority: 'lms.assignment.lateness.decide',
    });
    // ... and an edit of submission metadata cannot alter the result or create a penalty.
    await expect(
      w.tables.lms_lateness_consequences.updateMany({
        where: {},
        data: { deduction_points: new Prisma.Decimal('50') },
      }),
    ).rejects.toThrow('lms.append_only');
    expect(
      await codeOf(
        w.consequence.decide(
          'u-teacher',
          'asg-1',
          String(fact.id),
          {
            intent_id: intentId(639, 3),
            decision: 'deduction',
            deduction_points: '50',
            reason: 'second try',
          } as never,
          ADMIN_ROWS,
        ),
      ),
    ).toBe('ASSIGNMENT_VERSION_CONFLICT');
    expect(w.tables.lms_lateness_consequences.rows).toHaveLength(1);
    expect(w.tables.lms_lateness_facts.rows).toEqual([fact]);

    // Continued: the lateness review binds the exact receipt, deadline and extension
    // versions, and changing submission metadata rewrites neither authoritative record.
    const review = await w.audit.lateness('u-teacher', 'asg-1', {}, ADMIN_ROWS);
    expect(review.data[0]).toMatchObject({
      receipt_id: fact.receipt_id,
      deadline_instant: DUE.toISOString(),
      policy_version: 1,
      extension_version: 1,
      is_late: true,
      late_by_seconds: 2400,
    });
  } finally {
    jest.useRealTimers();
  }
}

// ---------------------------------------------------------------- 0640
/**
 * BP-BLUEPRINT-0640-AC-001: under a single-format policy a composite, an empty and a
 * wrong-type submission are each denied before attempt commit and the draft is kept.
 */
export async function scenario0640(port?: LmsLearnerPortFactory) {
  // Given an assignment allows only the text format and the learner has an allowed draft.
  const w = learnerWorld({}, { port });
  const draft = await w.learner.createDraft(
    'u-student',
    'asg-1',
    { intent_id: intentId(640, 1), text: 'my draft' },
    'idem-640-1',
  );
  expect(draft.attempt.state).toBe('draft');
  const refusal = (n: number, payload: Record<string, unknown>) =>
    refusalOf(
      w.learner.submit(
        'u-student',
        'asg-1',
        {
          intent_id: intentId(640, n),
          attempt_id: draft.attempt.id,
          ...payload,
        },
        `idem-640-${n}`,
      ),
    );
  // When the learner submits text plus a file reference plus an external link together.
  const composite = await refusal(2, {
    text: 'my essay',
    file_id: intentId(640, 99),
    link: 'https://example.org/essay',
  });
  // Then the submission is denied before attempt commit and the draft is kept.
  expect(composite).toMatchObject({
    code: 'SUBMISSION_PAYLOAD_INVALID',
    details: { reason: 'competing_payloads' },
  });
  const unchanged = () => {
    expect(w.tables.lms_assignment_attempts.rows).toHaveLength(1);
    expect(w.tables.lms_assignment_attempts.rows[0].state).toBe('draft');
    expect(w.tables.lms_attempt_versions.rows).toHaveLength(1);
    expect(w.tables.lms_attempt_versions.rows[0].text_content).toBe('my draft');
    expect(w.tables.lms_submission_receipts.rows).toHaveLength(0);
  };
  unchanged();
  // And an empty submission and a wrong-type submission fail the same way.
  expect(await refusal(3, {})).toMatchObject({
    code: 'SUBMISSION_PAYLOAD_INVALID',
    details: { reason: 'empty' },
  });
  expect(await refusal(4, { link: 'https://example.org/essay' })).toMatchObject(
    {
      code: 'SUBMISSION_PAYLOAD_INVALID',
      details: { reason: 'wrong_type' },
    },
  );
  unchanged();
  // And a policy permits only its exact shape: no composite is configurable, so the one
  // accepted shape is exactly one text value; a pair is refused under every format.
  const ok = await w.learner.submit(
    'u-student',
    'asg-1',
    {
      intent_id: intentId(640, 5),
      attempt_id: draft.attempt.id,
      text: 'final',
    },
    'idem-640-5',
  );
  expect(ok.version).toMatchObject({
    state: 'submitted',
    payload_type: 'text',
  });
  const link = learnerWorld({ submission_format: 'external_link' }, { port });
  expect(
    await refusalOf(
      link.learner.submit(
        'u-student',
        'asg-1',
        { intent_id: intentId(640, 6), text: 'x', link: 'https://example.org' },
        'idem-640-6',
      ),
    ),
  ).toMatchObject({ details: { reason: 'competing_payloads' } });
  expect(link.tables.lms_assignment_attempts.rows).toHaveLength(0);
}

// ---------------------------------------------------------------- 0641
/**
 * BP-BLUEPRINT-0641-AC-001: resubmit then withdraw; the latest projection reflects the
 * withdrawal, both contents and their provenance stay retrievable by an authorized auditor,
 * and an unauthorized caller cannot retrieve prior bytes.
 */
export async function scenario0641(port?: LmsLearnerPortFactory) {
  useClock();
  try {
    jest.setSystemTime(new Date('2026-11-20T09:00:00Z'));
    // Given attempt A1 was submitted with content C1 and the policy permits a second attempt.
    const w = learnerWorld({ attempts_allowed: 2 }, { port });
    const a1 = await w.learner.submit(
      'u-student',
      'asg-1',
      { intent_id: intentId(641, 1), text: 'content C1' },
      'idem-641-1',
    );
    // When the learner resubmits with C2, then withdraws the second attempt.
    jest.setSystemTime(new Date('2026-11-20T09:30:00Z'));
    const a2 = await w.learner.submit(
      'u-student',
      'asg-1',
      { intent_id: intentId(641, 2), text: 'content C2' },
      'idem-641-2',
    );
    const withdrawn = await w.learner.withdraw(
      'u-student',
      'asg-1',
      a2.attempt.id,
      { intent_id: intentId(641, 3), reason: 'meant to keep C1' },
      'idem-641-3',
    );
    // Then the latest projection reflects the withdrawal.
    expect(withdrawn.attempt.state).toBe('withdrawn');
    const latest = [...w.tables.lms_assignment_attempts.rows].sort(
      (x, y) => Number(y.attempt_no) - Number(x.attempt_no),
    )[0];
    expect(latest).toMatchObject({ attempt_no: 2, state: 'withdrawn' });
    expect(
      w.tables.lms_assignment_attempts.rows.find((r) => r.attempt_no === 1)
        ?.state,
    ).toBe('superseded');

    // And C1 and C2 and their outcome provenance remain retrievable by an auditor and are
    // neither deleted nor overwritten.
    const v1 = await w.audit.versions(
      'u-teacher',
      'asg-1',
      a1.attempt.id,
      {},
      ADMIN_ROWS,
    );
    const v2 = await w.audit.versions(
      'u-teacher',
      'asg-1',
      a2.attempt.id,
      {},
      ADMIN_ROWS,
    );
    expect(v1.data.map((v) => [v.state, v.text_content])).toEqual([
      ['submitted', 'content C1'],
      ['superseded', null],
    ]);
    expect(v2.data.map((v) => [v.state, v.text_content, v.reason])).toEqual([
      ['submitted', 'content C2', null],
      ['withdrawn', null, 'meant to keep C1'],
    ]);
    expect(w.tables.lms_submission_receipts.rows).toHaveLength(2);
    expect(
      w.tables.lms_submission_receipts.rows.map((r) =>
        r.received_at instanceof Date ? r.received_at.toISOString() : r,
      ),
    ).toEqual(['2026-11-20T09:00:00.000Z', '2026-11-20T09:30:00.000Z']);
    expect(w.tables.lms_lateness_facts.rows).toHaveLength(2);
    await expect(
      w.tables.lms_attempt_versions.updateMany({
        where: {},
        data: { text_content: 'overwritten' },
      }),
    ).rejects.toThrow('lms.append_only');

    // And an unauthorized caller cannot retrieve prior bytes.
    for (const rows of [
      [{ role: 'teacher', organization_id: 'school-y' }],
      [],
    ]) {
      await expect(
        w.audit.versions('u-teacher', 'asg-1', a1.attempt.id, {}, rows),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    w.tables.profiles.rows.push({ id: 'u-other', tenant_id: 'tenant-1' });
    w.tables.students.rows.push({
      id: 'stu-2',
      profile_id: 'u-other',
      tenant_id: 'tenant-1',
      organization_id: 'school-x',
      deleted_at: null,
    });
    await expect(
      w.learner.withdraw(
        'u-other',
        'asg-1',
        a1.attempt.id,
        { intent_id: intentId(641, 4), reason: 'not mine' },
        'idem-641-4',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  } finally {
    jest.useRealTimers();
  }
}
