import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { currentCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import { buildFakePrisma } from './lms-model-fake-prisma.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
const intent = (n: number) =>
  `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;

const VALID = {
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

async function setup(
  opts: {
    timezone?: string;
    filesEnabled?: boolean;
    format?: string | null;
  } = {},
) {
  const { prisma, tables } = buildFakePrisma({ timezone: opts.timezone });
  staffedAt(prisma, 'school-x', 'school-y');
  tables.profiles.rows.push({ id: 'u-teacher', tenant_id: 'tenant-1' });
  tables.user_roles.rows.push({
    user_id: 'u-teacher',
    tenant_id: 'tenant-1',
    role: 'admin',
    organization_id: null,
  });
  const draft: Record<string, unknown> = {
    id: 'asg-d',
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
    submission_format: opts.format === undefined ? null : opts.format,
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
  };
  draft.creator_assignment_version = await currentCreatorAssignmentVersion(
    prisma as never,
    'tenant-1',
    draft as never,
  );
  tables.lms_assignments.rows.push(draft);
  const profile = { filePurposesEnabled: opts.filesEnabled ?? false };
  return {
    prisma,
    tables,
    publish: new LmsAssignmentPublishService(prisma as never, profile),
    extension: new LmsAssignmentExtensionService(prisma as never, profile),
  };
}

const publishBody = (n: number, extra: Record<string, unknown> = {}) =>
  ({ intent_id: intent(n), ...VALID, ...extra }) as never;

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  describe('US-65.2 / FR-002 publish', () => {
    it('US-65.2: a valid draft binds an immutable policy version, a transition event and an audit fact in one commit', async () => {
      const { publish, tables } = await setup();
      const out = await publish.publish(
        'u-teacher',
        'asg-d',
        publishBody(1),
        ADMIN_ROWS,
      );
      expect(out.assignment).toMatchObject({
        lifecycle_state: 'published',
        policy_version: 1,
        assignment_version: 2,
        is_published: true,
      });
      expect(out.policy).toMatchObject({
        version: 1,
        kind: 'publish',
        max_score: '100',
        score_unit: 'points',
        score_precision: 2,
        due_local: '2026-11-20T14:00',
        tz_name: 'Africa/Nairobi',
        submission_format: 'text_entry',
        attempts_allowed: 2,
        lateness_rule_ref: 'none',
      });
      expect(out.policy.due_instant).toBe('2026-11-20T11:00:00.000Z');
      expect(tables.lms_assignment_transitions.rows).toEqual([
        expect.objectContaining({
          kind: 'publish',
          base_version: 1,
          to_policy_version: 1,
          actor_id: 'u-teacher',
          authority: 'lms.assignment.publish',
        }),
      ]);
      expect(tables.audit_logs.rows).toHaveLength(1);
      expect(tables.audit_logs.rows[0]).toMatchObject({
        action: 'LMS_ASSIGNMENT_PUBLISH',
        school_id: 'school-x',
      });
      // No mutable policy column is written: the update carries neither is_published nor a penalty.
      const data = tables.lms_assignments.updateMany.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('is_published');
      expect(data).not.toHaveProperty('late_penalty_percent');
      expect(data).not.toHaveProperty('allow_late_submission');
      // Every read carried the tenant (service_role bypasses RLS).
      expect(
        tables.lms_assignments.findFirst.mock.calls.every(
          (c: any) => c[0].where.tenant_id === 'tenant-1',
        ),
      ).toBe(true);
    });

    it.each([
      ['a zero maximum', { max_score: '0' }, 'max_score', 'not_positive'],
      ['a negative maximum', { max_score: '-5' }, 'max_score', 'not_a_decimal'],
      ['a missing maximum', { max_score: undefined }, 'max_score', 'required'],
      [
        'too many decimals for the precision',
        { max_score: '10.555' },
        'max_score',
        'precision_exceeded',
      ],
      ['a missing unit', { score_unit: ' ' }, 'score_unit', 'required'],
      [
        'a missing accommodation rule',
        { accommodation_rule_ref: undefined },
        'accommodation_rule_ref',
        'required',
      ],
      [
        'a missing extension rule',
        { extension_rule_ref: '' },
        'extension_rule_ref',
        'required',
      ],
      [
        'a missing lateness rule',
        { lateness_rule_ref: undefined },
        'lateness_rule_ref',
        'required',
      ],
      [
        'a missing correction rule',
        { correction_rule_ref: undefined },
        'correction_rule_ref',
        'required',
      ],
      [
        'a missing appeal rule',
        { appeal_rule_ref: undefined },
        'appeal_rule_ref',
        'required',
      ],
      [
        'no attempt allowance',
        { attempts_allowed: undefined },
        'attempts_allowed',
        'required',
      ],
      [
        'a missing due window',
        { due_local: undefined },
        'due_local',
        'required',
      ],
    ])(
      'FR-002: %s blocks publication with 422 and the failing input',
      async (_n, extra, input, reason) => {
        const { publish, tables } = await setup();
        const error = await publish
          .publish('u-teacher', 'asg-d', publishBody(1, extra), ADMIN_ROWS)
          .catch((e) => e);
        expect(error).toMatchObject({ code: 'ASSIGNMENT_POLICY_INVALID' });
        expect(error.getStatus()).toBe(422);
        expect(error.details.failing_inputs).toContainEqual({ input, reason });
        expect(tables.lms_assignment_policy_versions.rows).toHaveLength(0);
        expect(tables.lms_assignments.rows[0].lifecycle_state).toBe('draft');
      },
    );

    it('FR-002: publication lists every failing input at once, not just the first', async () => {
      const { publish } = await setup();
      const error = await publish
        .publish(
          'u-teacher',
          'asg-d',
          publishBody(1, {
            max_score: '0',
            score_unit: '',
            appeal_rule_ref: undefined,
            lateness_rule_ref: undefined,
          }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(
        error.details.failing_inputs.map((f: any) => f.input).sort(),
      ).toEqual([
        'appeal_rule_ref',
        'lateness_rule_ref',
        'max_score',
        'score_unit',
      ]);
    });

    it.each([
      [
        'a gap (the hour that never happened)',
        '2026-03-08T02:30',
        'ambiguous_gap',
      ],
      [
        'an overlap (the hour that happened twice)',
        '2026-11-01T01:30',
        'ambiguous_overlap',
      ],
      ['not a local date-time', '2026-13-45T99:99', 'invalid'],
    ])(
      'FR-002: a due value in %s blocks publication until disambiguated',
      async (_n, due, reason) => {
        const { publish } = await setup({ timezone: 'America/New_York' });
        const error = await publish
          .publish(
            'u-teacher',
            'asg-d',
            publishBody(1, { due_local: due }),
            ADMIN_ROWS,
          )
          .catch((e) => e);
        expect(error.details.failing_inputs).toContainEqual({
          input: 'due_local',
          reason,
        });
      },
    );

    it('FR-002: an unambiguous local value in a daylight-saving zone resolves to one instant', async () => {
      const { publish } = await setup({ timezone: 'America/New_York' });
      const out = await publish.publish(
        'u-teacher',
        'asg-d',
        publishBody(1, { due_local: '2026-11-01T03:00' }),
        ADMIN_ROWS,
      );
      expect(out.policy.due_instant).toBe('2026-11-01T08:00:00.000Z');
      expect(out.policy.tz_name).toBe('America/New_York');
    });

    it('FR-002: an assessment-plan component must exist, share the unit and carry an approved weight', async () => {
      const { publish, tables } = await setup();
      const component = '00000000-0000-4000-a000-000000000001';
      const bad = async (extra: Record<string, unknown>) =>
        publish
          .publish(
            'u-teacher',
            'asg-d',
            publishBody(1, { component_ref: component, ...extra }),
            ADMIN_ROWS,
          )
          .catch((e) => e);
      expect((await bad({})).details.failing_inputs).toContainEqual({
        input: 'component_ref',
        reason: 'not_found_in_plan',
      });
      tables.assessment_definition_versions.rows.push({
        id: component,
        tenant_id: 'tenant-1',
        organization_id: 'school-x',
        unit: 'marks',
        weight: new Prisma.Decimal('25'),
      });
      expect((await bad({})).details.failing_inputs).toContainEqual({
        input: 'score_unit',
        reason: 'unit_mismatch_with_plan_component',
      });
      expect(
        (await bad({ score_unit: 'marks', component_weight: '30' })).details
          .failing_inputs,
      ).toContainEqual({
        input: 'component_weight',
        reason: 'not_approved_by_plan',
      });
      const ok = await publish.publish(
        'u-teacher',
        'asg-d',
        publishBody(2, {
          score_unit: 'marks',
          component_ref: component,
          component_weight: '25',
        }),
        ADMIN_ROWS,
      );
      expect(ok.policy).toMatchObject({
        component_ref: component,
        component_weight: '25',
      });
    });

    it('US-65.2: publishing twice with the same intent replays the first result; the same intent with a different request is refused', async () => {
      const { publish, tables } = await setup();
      const first = await publish.publish(
        'u-teacher',
        'asg-d',
        publishBody(1),
        ADMIN_ROWS,
      );
      const again = await publish.publish(
        'u-teacher',
        'asg-d',
        publishBody(1),
        ADMIN_ROWS,
      );
      expect(again.policy.id).toBe(first.policy.id);
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(1);
      expect(tables.lms_assignment_transitions.rows).toHaveLength(1);
      const error = await publish
        .publish(
          'u-teacher',
          'asg-d',
          publishBody(1, { max_score: '50' }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(error).toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    });

    it('US-65.2: an already published assignment is refused with 409 ASSIGNMENT_PUBLISHED_IMMUTABLE under a new intent', async () => {
      const { publish } = await setup();
      await publish.publish('u-teacher', 'asg-d', publishBody(1), ADMIN_ROWS);
      const error = await publish
        .publish(
          'u-teacher',
          'asg-d',
          publishBody(2, { base_version: 2 }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(error).toMatchObject({ code: 'ASSIGNMENT_PUBLISHED_IMMUTABLE' });
      expect(error.getStatus()).toBe(409);
    });

    it('US-65.2: a stale base version answers 409 ASSIGNMENT_VERSION_CONFLICT with the current version and writes nothing', async () => {
      const { publish, tables } = await setup();
      const error = await publish
        .publish(
          'u-teacher',
          'asg-d',
          publishBody(1, { base_version: 7 }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(error).toMatchObject({
        code: 'ASSIGNMENT_VERSION_CONFLICT',
        details: { current_version: 1 },
      });
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(0);
    });

    it('US-65.2: two simultaneous publishes with different intents bind exactly one policy version', async () => {
      const { publish, tables } = await setup();
      const results = await Promise.allSettled([
        publish.publish('u-teacher', 'asg-d', publishBody(1), ADMIN_ROWS),
        publish.publish('u-teacher', 'asg-d', publishBody(2), ADMIN_ROWS),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(1);
      expect(tables.lms_assignment_transitions.rows).toHaveLength(1);
      expect(tables.audit_logs.rows).toHaveLength(1);
    });

    it('FR-003: a creator whose staff assignment went stale cannot publish and the draft is kept', async () => {
      const { publish, tables } = await setup();
      tables.user_roles.rows.length = 0; // the creator's role rows were revoked
      const error = await publish
        .publish('u-teacher', 'asg-d', publishBody(1), ADMIN_ROWS)
        .catch((e) => e);
      expect(error).toMatchObject({ code: 'ASSIGNMENT_CREATOR_STALE' });
      expect(tables.lms_assignments.rows[0].lifecycle_state).toBe('draft');
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(0);
    });

    it('US-65.2: a legacy row, another tenant, or a school the caller holds no role in answers 404', async () => {
      const { publish, tables } = await setup();
      tables.lms_assignments.rows[0].anchor_kind = 'legacy';
      await expect(
        publish.publish('u-teacher', 'asg-d', publishBody(1), ADMIN_ROWS),
      ).rejects.toBeInstanceOf(NotFoundException);
      tables.lms_assignments.rows[0].anchor_kind = 'class_subject';
      await expect(
        publish.publish('u-teacher', 'asg-d', publishBody(1), [
          { role: 'admin', organization_id: 'school-y' },
        ]),
      ).rejects.toBeInstanceOf(NotFoundException);
      tables.lms_assignments.rows[0].tenant_id = 'tenant-2';
      await expect(
        publish.publish('u-teacher', 'asg-d', publishBody(1), ADMIN_ROWS),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('FR-003 submission format at publication', () => {
    const FILE_POLICY = {
      allowed_categories: ['pdf', 'png'],
      max_files: 2,
      max_bytes: 10 * 1024 * 1024,
      accessibility_text_required: true,
      transfer_mode: 'reserved_upload',
    };
    const fileBody = (n: number, extra: Record<string, unknown> = {}) =>
      publishBody(n, {
        submission_format: 'file_upload',
        text_max_chars: undefined,
        file_policy: FILE_POLICY,
        ...extra,
      });

    it('FR-003: the file format stays dormant in the first-school profile', async () => {
      const { publish } = await setup({ filesEnabled: false });
      const error = await publish
        .publish('u-teacher', 'asg-d', fileBody(1), ADMIN_ROWS)
        .catch((e) => e);
      expect(error.details.failing_inputs).toContainEqual({
        input: 'submission_format',
        reason: 'file_format_disabled',
      });
    });

    it('FR-003: in a test profile a valid file policy is stored; the dormant ceilings are never widened', async () => {
      const { publish } = await setup({ filesEnabled: true });
      const ok = await publish.publish(
        'u-teacher',
        'asg-d',
        fileBody(1),
        ADMIN_ROWS,
      );
      expect(ok.policy.file_policy).toMatchObject({
        max_files: 2,
        transfer_mode: 'reserved_upload',
      });
      expect(ok.policy.text_max_chars).toBeNull();
      const widened = await setup({ filesEnabled: true });
      const error = await widened.publish
        .publish(
          'u-teacher',
          'asg-d',
          fileBody(2, {
            file_policy: {
              ...FILE_POLICY,
              max_bytes: 51 * 1024 * 1024,
              allowed_categories: ['exe'],
              transfer_mode: 'direct_multipart',
            },
          }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(error.details.failing_inputs).toEqual(
        expect.arrayContaining([
          { input: 'file_policy.max_bytes', reason: 'exceeds_dormant_ceiling' },
          {
            input: 'file_policy.allowed_categories',
            reason: 'unapproved_category',
          },
          { input: 'file_policy.transfer_mode', reason: 'unapproved_mode' },
        ]),
      );
    });

    it.each([
      [
        'a file policy on a text format',
        { file_policy: FILE_POLICY },
        'file_policy',
        'wrong_for_format',
      ],
      [
        'a text limit on a link format',
        { submission_format: 'external_link' },
        'text_max_chars',
        'wrong_for_format',
      ],
      [
        'a text limit above the hard ceiling',
        { text_max_chars: 60000 },
        'text_max_chars',
        'out_of_bounds',
      ],
      [
        'the quiz format before its model is accepted',
        { submission_format: 'online_quiz', text_max_chars: undefined },
        'submission_format',
        'quiz_reference_unavailable',
      ],
      [
        'an unknown format',
        { submission_format: 'telepathy' },
        'submission_format',
        'unknown_format',
      ],
      [
        'no format',
        { submission_format: undefined },
        'submission_format',
        'required',
      ],
    ])(
      'FR-003: %s is a wrong payload type for its format and blocks publication',
      async (_n, extra, input, reason) => {
        const { publish, tables } = await setup({ filesEnabled: true });
        const error = await publish
          .publish('u-teacher', 'asg-d', publishBody(1, extra), ADMIN_ROWS)
          .catch((e) => e);
        expect(error.details.failing_inputs).toContainEqual({ input, reason });
        expect(tables.lms_assignments.rows[0].lifecycle_state).toBe('draft');
      },
    );

    it('FR-003: a format that differs from the one the draft declared is refused', async () => {
      const { publish } = await setup({ format: 'external_link' });
      const error = await publish
        .publish(
          'u-teacher',
          'asg-d',
          publishBody(1, { text_max_chars: undefined }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(error.details.failing_inputs).toContainEqual({
        input: 'submission_format',
        reason: 'differs_from_draft',
      });
    });
  });

  describe('US-65.2 / FR-002 reasoned supersession', () => {
    const extendBody = (n: number, extra: Record<string, unknown> = {}) =>
      ({
        intent_id: intent(n),
        base_version: 2,
        kind: 'extension',
        reason: 'power outage on the due day',
        due_local: '2026-11-22T14:00',
        ...extra,
      }) as never;

    async function published() {
      const s = await setup();
      await s.publish.publish('u-teacher', 'asg-d', publishBody(1), ADMIN_ROWS);
      return s;
    }

    it('US-65.2: a due-window change after publication is a superseding version; the original stays retrievable and unchanged', async () => {
      const { extension, tables } = await published();
      const original = { ...tables.lms_assignment_policy_versions.rows[0] };
      const out = await extension.extend(
        'u-teacher',
        'asg-d',
        extendBody(2),
        ADMIN_ROWS,
      );
      expect(out.policy).toMatchObject({
        version: 2,
        kind: 'extension',
        supersedes_version: 1,
        reason: 'power outage on the due day',
        due_local: '2026-11-22T14:00',
        max_score: '100',
      });
      expect(out.assignment).toMatchObject({
        policy_version: 2,
        assignment_version: 3,
      });
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(2);
      expect(tables.lms_assignment_policy_versions.rows[0]).toEqual(original);
      const transition = tables.lms_assignment_transitions.rows[1];
      expect(transition).toMatchObject({
        kind: 'extension',
        base_version: 2,
        to_policy_version: 2,
        actor_id: 'u-teacher',
        authority: 'lms.assignment.extend',
        reason: 'power outage on the due day',
      });
      expect(tables.audit_logs.rows.map((r) => r.action)).toEqual([
        'LMS_ASSIGNMENT_PUBLISH',
        'LMS_ASSIGNMENT_EXTENSION',
      ]);
    });

    it('US-65.2: an extension needs a reason and a change, cannot bring the due time forward, and cannot touch a draft', async () => {
      const { extension, tables } = await published();
      const refused = (extra: Record<string, unknown>) =>
        extension
          .extend('u-teacher', 'asg-d', extendBody(9, extra), ADMIN_ROWS)
          .catch((e) => e);
      expect(await refused({ reason: '   ' })).toMatchObject({
        code: 'ASSIGNMENT_POLICY_INVALID',
      });
      expect(await refused({ due_local: undefined })).toMatchObject({
        code: 'ASSIGNMENT_POLICY_INVALID',
      });
      const earlier = await refused({ due_local: '2026-11-19T14:00' });
      expect(earlier.details.failing_inputs).toContainEqual({
        input: 'due_local',
        reason: 'not_an_extension',
      });
      // A correction with a reason may move it.
      const fixed = await extension.extend(
        'u-teacher',
        'asg-d',
        extendBody(10, { kind: 'correction', due_local: '2026-11-19T14:00' }),
        ADMIN_ROWS,
      );
      expect(fixed.policy.kind).toBe('correction');
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(2);
      tables.lms_assignments.rows[0].lifecycle_state = 'draft';
      expect(await refused({ intent_id: intent(11) })).toMatchObject({
        code: 'ASSIGNMENT_NOT_OPEN',
      });
    });

    it('US-65.2: an extension replays by intent and answers 409 on a stale base version', async () => {
      const { extension, tables } = await published();
      const first = await extension.extend(
        'u-teacher',
        'asg-d',
        extendBody(2),
        ADMIN_ROWS,
      );
      const again = await extension.extend(
        'u-teacher',
        'asg-d',
        extendBody(2),
        ADMIN_ROWS,
      );
      expect(again.policy.id).toBe(first.policy.id);
      expect(tables.lms_assignment_policy_versions.rows).toHaveLength(2);
      const stale = await extension
        .extend(
          'u-teacher',
          'asg-d',
          extendBody(3, { base_version: 2 }),
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(stale).toMatchObject({
        code: 'ASSIGNMENT_VERSION_CONFLICT',
        details: { current_version: 3 },
      });
    });

    it('US-65.2: no mutable penalty or percentage can be introduced: no such input exists on an extension', async () => {
      const { extension, tables } = await published();
      await extension.extend('u-teacher', 'asg-d', extendBody(2), ADMIN_ROWS);
      expect(
        Array.from(tables.lms_assignment_policy_versions.rows).length,
      ).toBeGreaterThan(0);
      for (const row of tables.lms_assignment_policy_versions.rows) {
        expect(Object.keys(row).join()).not.toMatch(/penalt|percent|deduct/);
      }
    });
  });
});
