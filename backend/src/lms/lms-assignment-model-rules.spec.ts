import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateLmsAssignmentDto } from './dto/create-lms-assignment.dto';
import {
  LmsAssignmentModelPublishDto,
  LmsAssignmentModelSubmitDto,
} from './dto/lms-assignment-model.dto';
import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsLatenessConsequenceService } from './lms-lateness-consequence.service';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from './lms-model-fake-prisma.spec-helper';
import { classifyLocalInterval } from './lms-assignment-policy-tz.helper';
import { evaluateLmsPolicyInputs } from './lms-assignment-policy.helper';
import { validateLmsSubmissionPayload } from './lms-submission-payload.helper';
import { deriveLateness } from './lms-lateness.helper';

const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
const DUE = new Date('2026-11-20T11:00:00Z');
const intent = (n: number) =>
  `00000000-0000-4000-b000-${String(n).padStart(12, '0')}`;

async function lateSubmission() {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(new Date(+DUE + 40 * 60 * 1000));
  const { prisma, tables } = buildFakePrisma();
  seedPublishedAssignment(tables);
  const submit = new LmsAttemptSubmitService(prisma as never);
  const out = await submit.submit(
    'u-student',
    'asg-1',
    { intent_id: intent(1), text: 'late work' } as never,
    'idem-1',
  );
  tables.user_roles.rows.push({
    user_id: 'u-teacher',
    tenant_id: 'tenant-1',
    role: 'admin',
    organization_id: null,
  });
  return {
    tables,
    out,
    service: new LmsLatenessConsequenceService(prisma as never),
    factId: out.lateness?.id as string,
  };
}

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  afterEach(() => jest.useRealTimers());

  describe('US-65.5 / FR-005 lateness consequence', () => {
    it('US-65.5: a late arrival leaves a fact and no consequence; nothing penalizes the submission', async () => {
      const { tables, out } = await lateSubmission();
      expect(out.lateness).toMatchObject({
        is_late: true,
        late_by_seconds: 2400,
      });
      expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
      expect(tables.lms_attempt_versions.rows[0]).not.toHaveProperty('score');
    });

    it('US-65.5: a penalty exists only as a separate authorized decision, audited in the same transaction', async () => {
      const { tables, service, factId, out } = await lateSubmission();
      const before = JSON.stringify([
        tables.lms_attempt_versions.rows,
        tables.lms_submission_receipts.rows,
        tables.lms_lateness_facts.rows,
      ]);
      const view = await service.decide(
        'u-teacher',
        'asg-1',
        factId,
        {
          intent_id: intent(2),
          decision: 'deduction',
          deduction_points: '2.5',
          reason: 'school policy 7.2',
        } as never,
        ADMIN_ROWS,
      );
      expect(view).toMatchObject({
        decision: 'deduction',
        deduction_points: '2.5',
        lateness_fact_id: factId,
      });
      expect(tables.lms_lateness_consequences.rows[0]).toMatchObject({
        decided_by: 'u-teacher',
        authority: 'lms.assignment.lateness.decide',
        reason: 'school policy 7.2',
      });
      expect(tables.audit_logs.rows.at(-1)).toMatchObject({
        action: 'LMS_LATENESS_CONSEQUENCE_DECIDED',
        resource_id: factId,
      });
      // The submission, receipt and fact are untouched by the decision.
      expect(
        JSON.stringify([
          tables.lms_attempt_versions.rows,
          tables.lms_submission_receipts.rows,
          tables.lms_lateness_facts.rows,
        ]),
      ).toBe(before);
      expect(out.attempt.state).toBe('submitted');
    });

    it('US-65.5: replay returns the stored decision; the same intent for another request, or a second decision for the fact, is refused', async () => {
      const { tables, service, factId } = await lateSubmission();
      const dto = {
        intent_id: intent(2),
        decision: 'none',
        reason: 'no treatment (LB-07)',
      } as never;
      const first = await service.decide(
        'u-teacher',
        'asg-1',
        factId,
        dto,
        ADMIN_ROWS,
      );
      const again = await service.decide(
        'u-teacher',
        'asg-1',
        factId,
        dto,
        ADMIN_ROWS,
      );
      expect(again.id).toBe(first.id);
      expect(tables.lms_lateness_consequences.rows).toHaveLength(1);
      await expect(
        service.decide(
          'u-teacher',
          'asg-1',
          factId,
          {
            intent_id: intent(2),
            decision: 'none',
            reason: 'different',
          } as never,
          ADMIN_ROWS,
        ),
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
      await expect(
        service.decide(
          'u-teacher',
          'asg-1',
          factId,
          {
            intent_id: intent(3),
            decision: 'deduction',
            deduction_points: '1',
            reason: 'r',
          } as never,
          ADMIN_ROWS,
        ),
      ).rejects.toMatchObject({ code: 'ASSIGNMENT_VERSION_CONFLICT' });
    });

    it.each([
      [
        'a deduction without points',
        { decision: 'deduction' },
        'deduction_points',
        'required',
      ],
      [
        'a non-positive deduction',
        { decision: 'deduction', deduction_points: '0' },
        'deduction_points',
        'not_positive',
      ],
      [
        'points on a no-treatment decision',
        { decision: 'none', deduction_points: '1' },
        'deduction_points',
        'wrong_for_decision',
      ],
    ])(
      'US-65.5: %s is refused with the failing input',
      async (_n, extra, input, reason) => {
        const { tables, service, factId } = await lateSubmission();
        const error = await service
          .decide(
            'u-teacher',
            'asg-1',
            factId,
            { intent_id: intent(4), reason: 'r', ...extra } as never,
            ADMIN_ROWS,
          )
          .catch((e) => e);
        expect(error.details.failing_inputs).toContainEqual({ input, reason });
        expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
      },
    );

    it('US-65.5: an on-time fact, a foreign school and an unknown fact cannot take a consequence', async () => {
      const { tables, service, factId } = await lateSubmission();
      await expect(
        service.decide(
          'u-teacher',
          'asg-1',
          factId,
          { intent_id: intent(5), decision: 'none', reason: 'r' } as never,
          [{ role: 'admin', organization_id: 'school-y' }],
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.decide(
          'u-teacher',
          'asg-1',
          intent(99),
          { intent_id: intent(6), decision: 'none', reason: 'r' } as never,
          ADMIN_ROWS,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      tables.lms_lateness_facts.rows[0].is_late = false;
      const onTime = await service
        .decide(
          'u-teacher',
          'asg-1',
          factId,
          { intent_id: intent(7), decision: 'none', reason: 'r' } as never,
          ADMIN_ROWS,
        )
        .catch((e) => e);
      expect(onTime.details.failing_inputs).toContainEqual({
        input: 'decision',
        reason: 'fact_is_not_late',
      });
    });

    it('FR-005: a failed audit write rolls the decision back', async () => {
      const { tables, service, factId } = await lateSubmission();
      tables.audit_logs.create.mockRejectedValueOnce(
        new Error('audit unavailable'),
      );
      await expect(
        service.decide(
          'u-teacher',
          'asg-1',
          factId,
          { intent_id: intent(8), decision: 'none', reason: 'r' } as never,
          ADMIN_ROWS,
        ),
      ).rejects.toThrow('audit unavailable');
      expect(tables.lms_lateness_consequences.rows).toHaveLength(0);
    });
  });

  describe('pure rules', () => {
    it('FR-005: lateness is exact at the boundary instant', () => {
      expect(deriveLateness(DUE, DUE)).toEqual({
        is_late: false,
        late_by_seconds: 0,
      });
      expect(deriveLateness(new Date(+DUE + 1), DUE)).toEqual({
        is_late: true,
        late_by_seconds: 1,
      });
      expect(deriveLateness(new Date(+DUE - 5000), DUE)).toEqual({
        is_late: false,
        late_by_seconds: 0,
      });
    });

    it('FR-002: local intervals classify gap, overlap, ok and invalid by the zone rules', () => {
      expect(
        classifyLocalInterval('America/New_York', '2026-03-08T02:30'),
      ).toBe('gap');
      expect(
        classifyLocalInterval('America/New_York', '2026-11-01T01:30'),
      ).toBe('overlap');
      expect(
        classifyLocalInterval('America/New_York', '2026-07-01T12:00'),
      ).toBe('ok');
      expect(classifyLocalInterval('Africa/Nairobi', '2026-03-08T02:30')).toBe(
        'ok',
      );
      expect(classifyLocalInterval('Africa/Nairobi', '2026-02-30T10:00')).toBe(
        'invalid',
      );
      expect(classifyLocalInterval('Africa/Nairobi', 'tomorrow')).toBe(
        'invalid',
      );
    });

    it('FR-002: policy maxima are compared as exact decimals, never as floats', () => {
      const base = {
        score_unit: 'points',
        score_precision: 1,
        due_local: '2026-11-20T14:00',
        submission_format: 'external_link',
        attempts_allowed: 1,
        accommodation_rule_ref: 'a0000000-0000-4000-8000-0000000acc01',
        extension_rule_ref: 'b',
        lateness_rule_ref: 'none',
        correction_rule_ref: 'c',
        appeal_rule_ref: 'd',
      };
      const ctx = {
        timezone: 'Africa/Nairobi',
        filesEnabled: false,
        component: null,
      };
      expect(
        evaluateLmsPolicyInputs(
          { ...base, max_score: '0.1' },
          ctx,
        ).resolved?.max_score.toString(),
      ).toBe('0.1');
      expect(
        evaluateLmsPolicyInputs({ ...base, max_score: '0.0' }, ctx).failing,
      ).toContainEqual({
        input: 'max_score',
        reason: 'not_positive',
      });
      expect(
        evaluateLmsPolicyInputs({ ...base, max_score: '0.15' }, ctx).failing,
      ).toContainEqual({
        input: 'max_score',
        reason: 'precision_exceeded',
      });
    });

    it('FR-006: a payload kind the format does not take is wrong-type, and an exact object, text or link is accepted', () => {
      const text = { submission_format: 'text_entry', text_max_chars: null };
      expect(validateLmsSubmissionPayload({ text: ' hi ' }, text)).toEqual({
        payload_type: 'text',
        text_content: ' hi ',
      });
      expect(() =>
        validateLmsSubmissionPayload({ file_id: intent(1) }, text),
      ).toThrow();
      expect(
        validateLmsSubmissionPayload(
          { file_id: intent(1) },
          { submission_format: 'file_upload', text_max_chars: null },
        ),
      ).toEqual({ payload_type: 'file', file_id: intent(1) });
      // A file id is opaque: a URL is never accepted in its place.
      expect(() =>
        validateLmsSubmissionPayload(
          { file_id: 'https://example.org/f.pdf' },
          { submission_format: 'file_upload', text_max_chars: null },
        ),
      ).toThrow();
    });
  });

  describe('DTO bounds', () => {
    const errorsFor = async (cls: any, plain: object) =>
      (
        await validate(plainToInstance(cls, plain), {
          whitelist: true,
          forbidNonWhitelisted: true,
        })
      ).map((e) => e.property);

    it('FR-002: a zero or negative maximum on create is refused, a positive one accepted', async () => {
      const base = {
        title: 't',
        description: 'd',
        class_id: intent(1),
        subject_id: intent(2),
      };
      for (const max_score of [0, -1]) {
        expect(
          await errorsFor(CreateLmsAssignmentDto, { ...base, max_score }),
        ).toContain('max_score');
      }
      expect(
        await errorsFor(CreateLmsAssignmentDto, { ...base, max_score: 0.5 }),
      ).toEqual([]);
    });

    it('FR-002: a score is a decimal string with a bounded shape; a JSON number or free text is refused', async () => {
      const base = { intent_id: intent(1), base_version: 1 };
      expect(
        await errorsFor(LmsAssignmentModelPublishDto, {
          ...base,
          max_score: 100,
        }),
      ).toContain('max_score');
      expect(
        await errorsFor(LmsAssignmentModelPublishDto, {
          ...base,
          max_score: '1e3',
        }),
      ).toContain('max_score');
      expect(
        await errorsFor(LmsAssignmentModelPublishDto, {
          ...base,
          max_score: '12.5',
        }),
      ).toEqual([]);
      expect(
        await errorsFor(LmsAssignmentModelPublishDto, {
          ...base,
          due_local: '2026-11-20 14:00',
        }),
      ).toContain('due_local');
    });

    it('FR-006: unknown fields are refused and the payload members are left to the typed payload rule', async () => {
      const base = { intent_id: intent(1) };
      expect(
        await errorsFor(LmsAssignmentModelSubmitDto, { ...base, score: 90 }),
      ).toContain('score');
      expect(
        await errorsFor(LmsAssignmentModelSubmitDto, {
          ...base,
          graded_by: intent(2),
        }),
      ).toContain('graded_by');
      expect(
        await errorsFor(LmsAssignmentModelSubmitDto, {
          ...base,
          attempt_id: 'x',
        }),
      ).toContain('attempt_id');
      // A competing or wrong-type payload passes the DTO and is refused by the payload rule
      // with the typed SUBMISSION_PAYLOAD_INVALID (see the attempt specs).
      expect(
        await errorsFor(LmsAssignmentModelSubmitDto, {
          ...base,
          text: 5,
          link: ['x'],
        }),
      ).toEqual([]);
    });
  });
});
