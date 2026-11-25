import { ErrorCode } from '../common/errors/error-codes';
import {
  build,
  codeOf,
  dto,
  offerId,
  requestAs,
  TENANT,
} from './testing/admissions-capacity.spec-helper';

// FR-019 (INV-CONC-002, INV-CONC-008, INV-CONC-030, features/feature-04-admissions.md).
// The real capacity controller and service: a mutation is ZERO_OR_ONE per intent,
// the intent is bound to its effect digest, and capacity eligibility is arbitrated
// by the authoritative write itself.

describe('INV-CONC-002 INV-CONC-008 INV-CONC-030 FR-019: ZERO_OR_ONE effect bound to intent and digest, capacity arbitrated by the write', () => {
  it('commits one reservation per intent, refuses a changed digest, and never over-books capacity', async () => {
    const { controller, double } = await build({ capacity: 1, offers: 2 });
    const first = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto({ intent_id: 'intent-fr019-bind-1' }),
    );
    const replay = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto({ intent_id: 'intent-fr019-bind-1' }),
    );
    const changed = await controller
      .reserve(
        requestAs(TENANT),
        offerId(1),
        dto({
          intent_id: 'intent-fr019-bind-1',
          period_id: '90000000-0000-0000-0000-00000000f0fe',
        }),
      )
      .catch((error: unknown) => error);
    const other = await controller
      .reserve(
        requestAs(TENANT),
        offerId(2),
        dto({ intent_id: 'intent-fr019-bind-2' }),
      )
      .catch((error: unknown) => error);

    expect(replay.id).toBe(first.id);
    expect(codeOf(changed)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(codeOf(other)).toBe(ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED);
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
  });

  it('lets exactly one of two concurrent intents win the last place', async () => {
    const { controller, double } = await build({ capacity: 1, offers: 2 });

    const outcomes = await Promise.allSettled([
      controller.reserve(
        requestAs(TENANT),
        offerId(1),
        dto({ intent_id: 'intent-fr019-race-1' }),
      ),
      controller.reserve(
        requestAs(TENANT),
        offerId(2),
        dto({ intent_id: 'intent-fr019-race-2' }),
      ),
    ]);

    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
  });
});
