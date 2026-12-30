import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  TertiaryAttendanceDecisionPageQueryDto,
  TertiaryExamEligibilityQueryDto,
  TertiaryProjectionQueryDto,
  TertiaryRecordEligibilityDecisionDto,
} from './dto/tertiary-attendance-decisions.dto';
import {
  TertiaryDecideAppealDto,
  TertiaryDecideExceptionDto,
  TertiaryFileAppealDto,
  TertiaryRequestExceptionDto,
} from './dto/tertiary-exceptions-appeals.dto';
import {
  TertiaryDecideExcuseDto,
  TertiaryRequestExcuseDto,
} from './dto/tertiary-excuses.dto';
import {
  TertiaryIssueNoticeDto,
  TertiaryWithdrawNoticeDto,
} from './dto/tertiary-notices.dto';
import { TertiaryConfigureLatePolicyDto } from './dto/tertiary-late-policy.dto';
import { TertiaryEngagementQueryDto } from './dto/tertiary-engagement.dto';
import { TertiaryFeaturePhoneCheckInDto } from './dto/tertiary-feature-phone.dto';
import {
  TertiaryRecordBoundaryCaseDto,
  TertiaryRecordCaptureMethodEvidenceDto,
} from './dto/tertiary-activation-evidence.dto';
import { TERTIARY_BOUNDARY_CASES } from '../common/graph-tertiary-attendance-decisions-policy-helper';

const U = '77777777-7777-4777-8777-777777777777';
const U2 = '88888888-8888-4888-8888-888888888888';

type Ctor<T> = new () => T;
async function errorsOf<T extends object>(
  cls: Ctor<T>,
  body: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body) as object, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property).sort();
}

/** Valid body plus the single-property breakages that must each be rejected. */
const cases: Array<{
  name: string;
  cls: Ctor<object>;
  valid: Record<string, unknown>;
  invalid: Array<[string, Record<string, unknown>, string]>;
}> = [
  {
    name: 'TertiaryRecordEligibilityDecisionDto',
    cls: TertiaryRecordEligibilityDecisionDto,
    valid: {
      intent_id: U,
      learner_id: U,
      cohort_id: U,
      exam_ref: U,
      exam_version: 1,
      rule_id: U,
      projection_version: 'pv',
      base_version: 0,
      state: 'ELIGIBLE',
      kind: 'DECISION',
      reason: 'ok',
    },
    invalid: [
      ['exam_version below 1', { exam_version: 0 }, 'exam_version'],
      ['negative base_version', { base_version: -1 }, 'base_version'],
      ['unknown kind', { kind: 'FORCE' }, 'kind'],
      ['empty reason', { reason: '' }, 'reason'],
      ['over-long reason', { reason: 'x'.repeat(2001) }, 'reason'],
      ['non-uuid supersedes_id', { supersedes_id: 'nope' }, 'supersedes_id'],
      [
        'bad override_expires',
        { override_expires: 'tomorrow' },
        'override_expires',
      ],
      ['unexpected field', { is_admin: true }, 'is_admin'],
    ],
  },
  {
    name: 'TertiaryRequestExceptionDto',
    cls: TertiaryRequestExceptionDto,
    valid: {
      intent_id: U,
      learner_id: U,
      exam_ref: U,
      exam_version: 2,
      rule_id: U,
      exception_policy_id: U2,
      reason: 'hardship',
      evidence_refs: ['ev'],
      expires_at: '2026-12-01T00:00:00Z',
    },
    invalid: [
      ['no evidence', { evidence_refs: [] }, 'evidence_refs'],
      [
        'too much evidence',
        { evidence_refs: Array.from({ length: 21 }, () => 'e') },
        'evidence_refs',
      ],
      ['non-string evidence', { evidence_refs: [1] }, 'evidence_refs'],
      ['bad expiry', { expires_at: 'soon' }, 'expires_at'],
    ],
  },
  {
    name: 'TertiaryDecideExceptionDto',
    cls: TertiaryDecideExceptionDto,
    valid: { intent_id: U, outcome: 'APPROVED', reason: 'ok' },
    invalid: [
      ['unknown outcome', { outcome: 'MAYBE' }, 'outcome'],
      ['blank reason', { reason: '' }, 'reason'],
    ],
  },
  {
    name: 'TertiaryFileAppealDto',
    cls: TertiaryFileAppealDto,
    valid: {
      intent_id: U,
      target_kind: 'NOTICE',
      target_id: U,
      base_version: 1,
      reasons: 'unfair',
    },
    invalid: [
      ['unknown target kind', { target_kind: 'GRADE' }, 'target_kind'],
      ['base_version 0', { base_version: 0 }, 'base_version'],
      ['fractional base_version', { base_version: 1.5 }, 'base_version'],
      ['over-long reasons', { reasons: 'x'.repeat(4001) }, 'reasons'],
    ],
  },
  {
    name: 'TertiaryDecideAppealDto',
    cls: TertiaryDecideAppealDto,
    valid: {
      intent_id: U,
      outcome: 'UPHELD',
      base_version: 0,
      reasons: 'evidence',
    },
    invalid: [
      ['unknown outcome', { outcome: 'PARTIAL' }, 'outcome'],
      ['negative base_version', { base_version: -1 }, 'base_version'],
      [
        'base_version over int max',
        { base_version: 2147483648 },
        'base_version',
      ],
    ],
  },
  {
    name: 'TertiaryRequestExcuseDto',
    cls: TertiaryRequestExcuseDto,
    valid: {
      intent_id: U,
      session_id: U,
      learner_id: U,
      policy_rule_id: U,
      reason_category: 'illness',
    },
    invalid: [
      ['missing category', { reason_category: '' }, 'reason_category'],
      [
        'over-long minimum_evidence',
        { minimum_evidence: 'x'.repeat(501) },
        'minimum_evidence',
      ],
      [
        'too many health refs',
        { health_evidence_refs: ['a', 'b', 'c', 'd', 'e', 'f'] },
        'health_evidence_refs',
      ],
      [
        'non-array health refs',
        { health_evidence_refs: 'a' },
        'health_evidence_refs',
      ],
    ],
  },
  {
    name: 'TertiaryDecideExcuseDto',
    cls: TertiaryDecideExcuseDto,
    valid: {
      intent_id: U,
      outcome: 'REJECTED',
      base_version: 0,
      reason: 'no evidence',
    },
    invalid: [
      ['unknown outcome', { outcome: 'HOLD' }, 'outcome'],
      [
        'over-long denominator_effect',
        { denominator_effect: 'x'.repeat(101) },
        'denominator_effect',
      ],
    ],
  },
  {
    name: 'TertiaryIssueNoticeDto',
    cls: TertiaryIssueNoticeDto,
    valid: {
      intent_id: U,
      learner_id: U,
      cohort_id: U,
      projection_version: 'pv',
      policy_rule_id: U,
      wording_key: 'attendance.advisory',
      locale: 'en-GB',
      audiences: ['LEARNER'],
      channels: ['IN_APP'],
      carries_sensitive_percentage: false,
    },
    invalid: [
      ['uppercase wording key', { wording_key: 'Advisory' }, 'wording_key'],
      ['malformed locale', { locale: 'english!' }, 'locale'],
      ['no audiences', { audiences: [] }, 'audiences'],
      [
        'duplicate audiences',
        { audiences: ['LEARNER', 'LEARNER'] },
        'audiences',
      ],
      ['unknown audience', { audiences: ['PRINCIPAL'] }, 'audiences'],
      ['no channels', { channels: [] }, 'channels'],
      [
        'non-boolean sensitivity flag',
        { carries_sensitive_percentage: 'yes' },
        'carries_sensitive_percentage',
      ],
    ],
  },
  {
    name: 'TertiaryWithdrawNoticeDto',
    cls: TertiaryWithdrawNoticeDto,
    valid: { intent_id: U, reason: 'excused' },
    invalid: [['blank reason', { reason: '' }, 'reason']],
  },
  {
    name: 'TertiaryConfigureLatePolicyDto',
    cls: TertiaryConfigureLatePolicyDto,
    valid: {
      intent_id: U,
      base_version: 0,
      remove: false,
      grace_interval_minutes: 10,
      late_state_meaning: 'late',
    },
    invalid: [
      [
        'grace missing when not removing',
        { grace_interval_minutes: undefined },
        'grace_interval_minutes',
      ],
      [
        'meaning missing when not removing',
        { late_state_meaning: '' },
        'late_state_meaning',
      ],
      ['non-boolean remove', { remove: 'no' }, 'remove'],
    ],
  },
  {
    name: 'TertiaryEngagementQueryDto',
    cls: TertiaryEngagementQueryDto,
    valid: { model_rule_id: U, limit: '10' },
    invalid: [
      ['non-uuid model rule', { model_rule_id: 'x' }, 'model_rule_id'],
      ['over-long cohort key', { cohort_key: 'x'.repeat(201) }, 'cohort_key'],
      ['limit over 100', { limit: '101' }, 'limit'],
    ],
  },
  {
    name: 'TertiaryFeaturePhoneCheckInDto',
    cls: TertiaryFeaturePhoneCheckInDto,
    valid: {
      channel: 'SMS',
      replay_key: 'k',
      msisdn_token: 'tok',
      code: 'AB12',
    },
    invalid: [
      ['unknown channel', { channel: 'WHATSAPP' }, 'channel'],
      ['code with symbols', { code: 'AB-12' }, 'code'],
      ['code too long', { code: 'A'.repeat(33) }, 'code'],
      ['blank replay key', { replay_key: '' }, 'replay_key'],
    ],
  },
  {
    name: 'TertiaryRecordCaptureMethodEvidenceDto',
    cls: TertiaryRecordCaptureMethodEvidenceDto,
    valid: {
      intent_id: U,
      evidence_kind: 'coercion',
      measured: true,
      measurement: { a: 1 },
      evidence_ref: 'ev',
      measured_at: '2026-11-01T00:00:00Z',
      expires_at: '2027-11-01T00:00:00Z',
    },
    invalid: [
      ['unknown kind', { evidence_kind: 'vibes' }, 'evidence_kind'],
      ['non-boolean measured', { measured: 'yes' }, 'measured'],
      ['bad measured_at', { measured_at: 'x' }, 'measured_at'],
    ],
  },
  {
    name: 'TertiaryRecordBoundaryCaseDto',
    cls: TertiaryRecordBoundaryCaseDto,
    valid: {
      intent_id: U,
      operation: 'tertiary.capture',
      case_name: TERTIARY_BOUNDARY_CASES[0],
      passed: true,
      expected_result: 'a',
      safe_signal: 'b',
      containment: 'c',
      recovery: 'd',
      evidence_ref: 'e',
    },
    invalid: [
      ['uppercase operation', { operation: 'Capture' }, 'operation'],
      ['unknown case', { case_name: 'nothing' }, 'case_name'],
      ['blank recovery', { recovery: '' }, 'recovery'],
    ],
  },
  {
    name: 'TertiaryProjectionQueryDto',
    cls: TertiaryProjectionQueryDto,
    valid: { learner_id: U, cohort_id: U },
    invalid: [['non-uuid cohort', { cohort_id: '1' }, 'cohort_id']],
  },
  {
    name: 'TertiaryExamEligibilityQueryDto',
    cls: TertiaryExamEligibilityQueryDto,
    valid: { learner_id: U, exam_version: '3', rule_id: U },
    invalid: [
      ['exam_version 0', { exam_version: '0' }, 'exam_version'],
      ['non-numeric exam_version', { exam_version: 'x' }, 'exam_version'],
    ],
  },
  {
    name: 'TertiaryAttendanceDecisionPageQueryDto',
    cls: TertiaryAttendanceDecisionPageQueryDto,
    valid: { limit: '100', cursor: U },
    invalid: [
      ['limit 0', { limit: '0' }, 'limit'],
      ['non-uuid cursor', { cursor: 'abc' }, 'cursor'],
    ],
  },
];

describe('feature 86 request DTOs reject what the services must never see', () => {
  describe.each(cases)('$name', ({ cls, valid, invalid }) => {
    it('accepts a well-formed body', async () => {
      expect(await errorsOf(cls, valid)).toEqual([]);
    });
    it.each(invalid)('rejects %s', async (_label, patch, property) => {
      expect(await errorsOf(cls, { ...valid, ...patch })).toContain(property);
    });
  });

  it('lets a removal skip the late-policy fields that a configuration requires', async () => {
    expect(
      await errorsOf(TertiaryConfigureLatePolicyDto, {
        intent_id: U,
        base_version: 1,
        remove: true,
      }),
    ).toEqual([]);
  });
});
