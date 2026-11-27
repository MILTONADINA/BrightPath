import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LearnerMembershipBatchDto,
  LearnerMembershipDecisionDto,
  LearnerMembershipDecisionViewDto,
  LearnerMembershipPageQueryDto,
} from './dto/learner-membership.dto';
import * as ops from './learner-membership-operations';
import * as route from './learner-membership-route.helper';
import { ProgressionDecisionsController } from './progression-decisions.controller';
import {
  LearnerMembershipTransferAdmitDto,
  LearnerMembershipTransferExportDto,
} from './dto/learner-membership-transfer.dto';

/** FR-002 (BP-GLOBAL-AC-002): bounded, closed, whitelisted DTOs and capped pages. */
const strict = { whitelist: true, forbidNonWhitelisted: true };

async function errorsOf<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) {
  return validate(plainToInstance(cls, body), strict);
}

const validDecision = () => ({
  kind: 'promote',
  learner_id: randomUUID(),
  // Compare-and-set source (conflict on a membership changed meanwhile).
  source_membership_id: randomUUID(),
  policy_version_id: randomUUID(),
  evidence: {
    snapshot_ref: 'snap/1',
    components: [
      { key: 'final_results', state: 'approved', version_ref: 'r/1' },
    ],
  },
  reason: 'Reviewed and decided',
  effective_from: '2027-01-11',
  target_cohort_id: randomUUID(),
  notice_ref: 'notice/1',
  appeal_ref: 'appeal/1',
  apply_mode: 'immediate',
  intent_id: randomUUID(),
});

describe('FR-002 learner-membership DTO validation', () => {
  it('accepts a complete decision', async () => {
    expect(
      await errorsOf(LearnerMembershipDecisionDto, validDecision()),
    ).toHaveLength(0);
  });

  it.each([
    [
      'an unknown kind (no probation/standing transition exists)',
      { kind: 'probation' },
    ],
    ['a non-uuid learner', { learner_id: 'abc' }],
    ['an oversized reason', { reason: 'x'.repeat(2001) }],
    ['a non-local date', { effective_from: '11/01/2027' }],
    [
      'a missing target cohort for a promotion',
      { target_cohort_id: undefined },
    ],
    ['an unknown apply mode', { apply_mode: 'auto' }],
  ])('rejects %s', async (_label, patch) => {
    expect(
      (
        await errorsOf(LearnerMembershipDecisionDto, {
          ...validDecision(),
          ...patch,
        })
      ).length,
    ).toBeGreaterThan(0);
  });

  it('rejects score, attendance or balance fields: they cannot be sent to decide', async () => {
    for (const extra of [
      { average_score: 82 },
      { attendance_rate: 0.95 },
      { balance: '0.00' },
    ]) {
      expect(
        (
          await errorsOf(LearnerMembershipDecisionDto, {
            ...validDecision(),
            ...extra,
          })
        ).length,
      ).toBeGreaterThan(0);
    }
  });

  it('rejects tenant or school ids in the body', async () => {
    expect(
      (
        await errorsOf(LearnerMembershipDecisionDto, {
          ...validDecision(),
          tenant_id: randomUUID(),
        })
      ).length,
    ).toBeGreaterThan(0);
  });

  it('caps a batch at 100 items with unique decisions', async () => {
    const item = () => ({
      decision_id: randomUUID(),
      item_intent_id: randomUUID(),
    });
    const over = Array.from({ length: 101 }, item);
    expect(
      (
        await errorsOf(LearnerMembershipBatchDto, {
          items: over,
          intent_id: randomUUID(),
        })
      ).length,
    ).toBeGreaterThan(0);
    const dup = item();
    expect(
      (
        await errorsOf(LearnerMembershipBatchDto, {
          items: [dup, { ...dup, item_intent_id: randomUUID() }],
          intent_id: randomUUID(),
        })
      ).length,
    ).toBeGreaterThan(0);
  });

  it('caps a page at 100', async () => {
    expect(
      (await errorsOf(LearnerMembershipPageQueryDto, { limit: '101' })).length,
    ).toBeGreaterThan(0);
    expect(
      await errorsOf(LearnerMembershipPageQueryDto, { limit: '100' }),
    ).toHaveLength(0);
  });

  it('refuses unmapped sensitive data inside a transfer-in packet', async () => {
    const body = {
      source_ref: 'school/x',
      packet: {
        full_name: 'Ama Mensah',
        date_of_birth: '2014-05-02',
        external_learner_ref: 'x/1',
        medical_notes: 'n',
      },
      intent_id: randomUUID(),
    };
    expect(
      (await errorsOf(LearnerMembershipTransferAdmitDto, body)).length,
    ).toBeGreaterThan(0);
  });

  it('requires the irreversible-download acknowledgement on an export', async () => {
    const body = {
      fields: ['full_name'],
      recipient_confirmation_ref: 'confirm/1',
      basis_ref: 'basis/1',
      expires_at: '2030-01-01T00:00:00.000Z',
      irreversible_download_acknowledged: false,
      intent_id: randomUUID(),
    };
    expect(
      (await errorsOf(LearnerMembershipTransferExportDto, body)).length,
    ).toBeGreaterThan(0);
  });
});

/**
 * FR-008 (BP-GLOBAL-AC-013) is asserted here because its row-named file is not
 * in this coder's write scope: exactly one applicability cell per global
 * criterion and row, PENDING blocks activation, and the operation/capability
 * vocabulary is published from the backend through OpenAPI extensions.
 */
describe('FR-008 applicability and backend-owned vocabulary', () => {
  it('carries exactly one cell per global criterion for every owned row', () => {
    for (const row of ops.LEARNER_MEMBERSHIP_REQUIREMENT_ROWS) {
      const cells = ops.LEARNER_MEMBERSHIP_GLOBAL_APPLICABILITY[row].cells;
      expect(Object.keys(cells).sort()).toEqual([
        ...ops.GLOBAL_ACCEPTANCE_CRITERIA,
      ]);
      expect(
        Object.values(cells).every((v) => v === 'APPLIES' || v === 'PENDING'),
      ).toBe(true);
    }
    expect(
      ops.LEARNER_MEMBERSHIP_GLOBAL_APPLICABILITY['BP-PROGRESSION-PROMOTE-001']
        .cells['005'],
    ).toBe('PENDING');
    expect(
      ops.LEARNER_MEMBERSHIP_GLOBAL_APPLICABILITY['BP-BLUEPRINT-0211-001']
        .cells['013'],
    ).toBe('APPLIES');
  });

  it('maps every catalogue operation to its rows, and PENDING blocks activation', () => {
    for (const id of ops.LEARNER_MEMBERSHIP_OPERATION_IDS) {
      expect(ops.activationBlockers(id).length).toBeGreaterThan(0);
      expect(() =>
        ops.admittedLearnerMembershipOperations(new Set([id])),
      ).toThrow(/not activatable/);
    }
    expect(ops.admittedLearnerMembershipOperations(new Set()).size).toBe(0);
  });

  it('publishes operation id, capabilities and effect on each decision route', () => {
    const handler = ProgressionDecisionsController.prototype.record;
    const extensions = Reflect.getMetadata(
      'swagger/apiExtension',
      handler,
    ) as Record<string, unknown>;
    expect(extensions[route.LEARNER_MEMBERSHIP_OPERATION_EXTENSION]).toBe(
      'PROGRESSION_DECISION_RECORD',
    );
    expect(extensions[route.LEARNER_MEMBERSHIP_CAPABILITIES_EXTENSION]).toEqual(
      ['progression.promote', 'progression.repeat', 'progression.graduate'],
    );
    expect(extensions[route.LEARNER_MEMBERSHIP_EFFECT_EXTENSION]).toBe(
      'ZERO_OR_ONE',
    );
  });

  it('marks nullable response fields in the decision view contract', () => {
    const props = Reflect.getMetadata(
      'swagger/apiModelProperties',
      LearnerMembershipDecisionViewDto.prototype,
      'effect_id',
    ) as { nullable?: boolean };
    expect(props.nullable).toBe(true);
  });
});
