import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LearnerMembershipDecisionDto } from '../dto/learner-membership.dto';

/**
 * Feature 22 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned and their states, keyboard operation and names are proved by
 * the portal BP-GLOBAL-AC-008.FR-007*.test.tsx files; this backend half proves
 * the locale-neutral contract behind them: a decision date is an ISO-8601 calendar date, and a
 * Western display format is refused rather than guessed.
 */
const decision = (effective_from: string) => ({
  kind: 'promote',
  learner_id: randomUUID(),
  source_membership_id: randomUUID(),
  policy_version_id: randomUUID(),
  evidence: {
    snapshot_ref: 'snap/1',
    components: [
      { key: 'final_results', state: 'approved', version_ref: 'r/1' },
    ],
  },
  reason: 'Reviewed and decided',
  effective_from,
  target_cohort_id: randomUUID(),
  notice_ref: 'notice/1',
  appeal_ref: 'appeal/1',
  apply_mode: 'immediate',
  intent_id: randomUUID(),
});

describe('feature 22 FR-007 learner-membership screen contract (portal screens proved in the portal lane)', () => {
  it('feature 22 BP-GLOBAL-AC-008 FR-007 the screens are portal-owned and proved in apps/portal/src/pages/learner-membership/__tests__ (BP-GLOBAL-AC-008.FR-007*.test.tsx); the backend contract behind them: decision dates are ISO-8601 and a Western display date is refused', async () => {
    const strict = { whitelist: true, forbidNonWhitelisted: true };
    const errorsFor = async (date: string) =>
      (
        await validate(
          plainToInstance(LearnerMembershipDecisionDto, decision(date)),
          strict,
        )
      ).map((e) => e.property);
    expect(await errorsFor('2027-01-11')).toEqual([]);
    for (const western of ['11/01/2027', '01-11-2027', 'Jan 11, 2027']) {
      expect(await errorsFor(western)).toContain('effective_from');
    }
  });
});
