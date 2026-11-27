import { replayPriorIntent } from './university-registration-outcome.helper';
import { universityTestContext } from './university-test-context.spec-helper';

/**
 * FR-008 lost-response reconcile for an aggregate committed before course
 * outcomes were persisted: it is all-or-none with every reserved course committed.
 */
describe('replayPriorIntent for a pre-outcome aggregate', () => {
  const ctx = universityTestContext('t1', 'u1', 'registrar', 'org-a');
  const dto = {
    intent_id: 'intent-legacy',
    student_id: 'stu-1',
    academic_year_id: 'ay-1',
    semester: 1,
    base_version: 0,
    all_or_none: true,
  } as never;
  const tx = {
    tertiary_registration_aggregates: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'agg-1',
        organization_id: 'org-a',
        student_id: 'stu-1',
        academic_year_id: 'ay-1',
        semester: 1,
        all_or_none: null,
        status: 'committed',
        base_version: 3,
        fee_decision: null,
      }),
    },
    tertiary_course_reservations: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { offering_id: 'off-b' },
          { offering_id: 'off-a' },
        ]),
    },
    tertiary_registration_course_outcomes: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    tertiary_registration_fee_obligations: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };

  it('treats every reserved course as committed and the aggregate as all-or-none', async () => {
    const result = await replayPriorIntent(tx as never, ctx, dto, [
      'off-a',
      'off-b',
    ]);
    expect(result).toMatchObject({
      status: 'replayed',
      aggregate_status: 'committed',
      aggregate_id: 'agg-1',
      base_version: 3,
      all_or_none: true,
      complete: true,
      course_outcomes: [
        { offering_id: 'off-a', outcome: 'committed', reason: null },
        { offering_id: 'off-b', outcome: 'committed', reason: null },
      ],
      fee: { decision: 'no_approved_fee_policy', obligations: [] },
    });
    expect(
      tx.tertiary_course_reservations.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 'org-a',
      aggregate_id: 'agg-1',
    });
  });

  it('refuses the same intent naming a different course set', async () => {
    await expect(
      replayPriorIntent(tx as never, ctx, dto, ['off-a']),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'INTENT_ID_REUSED' }),
    });
  });
});
