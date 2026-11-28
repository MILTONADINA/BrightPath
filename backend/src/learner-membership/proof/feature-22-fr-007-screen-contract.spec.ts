import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LearnerMembershipDecisionDto } from '../dto/learner-membership.dto';

/**
 * Feature 22 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009). The screens are
 * portal-owned, so this backend lane can prove only the locale-neutral
 * contract behind them: a decision date is an ISO-8601 calendar date, and a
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

describe('feature 22 FR-007 learner-membership screen contract (unproven row, see the test title)', () => {
  it('feature 22 BP-GLOBAL-AC-008 FR-007 NOT_PROVEN (WCAG 2.2 AA, loading/empty/error/offline/denied states, keyboard operation, screen-reader names and MUI v7 are properties of portal screens; no screen of this feature is tested in this backend lane): decision dates are ISO-8601 and a Western display date is refused', async () => {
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
