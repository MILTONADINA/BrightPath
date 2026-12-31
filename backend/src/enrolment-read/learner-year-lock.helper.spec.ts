/**
 * Feature 96 FR-023: the learner-year locks are taken once each, in one sorted
 * order whatever order the caller lists them, on the canonical form of the ids.
 */
import { lockLearnerYears } from './learner-year-lock.helper';

/** The lock keys a call takes, in the order it takes them. */
async function taken(
  pairs: { learnerId: string; academicYearId: string }[],
): Promise<unknown[]> {
  const keys: unknown[] = [];
  await lockLearnerYears(
    {
      enrolment_memberships: {} as never,
      $executeRaw: ((sql: { values: unknown[] }) => {
        keys.push(sql.values[0]);
        return Promise.resolve(0);
      }) as never,
    },
    'Tenant',
    pairs,
  );
  return keys;
}

describe('BP-ENROLMENT-CREATE-001 FR-023: the learner-year lock', () => {
  const a = { learnerId: 'aaaa', academicYearId: 'y1' };
  const b = { learnerId: 'bbbb', academicYearId: 'y1' };

  it('takes each key once, sorted, whatever the order and the letter case', async () => {
    const expected = [
      'enrolment-learner-year:tenant:aaaa:y1',
      'enrolment-learner-year:tenant:bbbb:y1',
    ];
    await expect(taken([a, b, a])).resolves.toEqual(expected);
    await expect(
      taken([b, { learnerId: 'AAAA', academicYearId: 'Y1' }, a]),
    ).resolves.toEqual(expected);
  });

  it('takes nothing on a client with no membership store', async () => {
    const execute = jest.fn();
    await lockLearnerYears({ $executeRaw: execute }, 'tenant', [a]);
    expect(execute).not.toHaveBeenCalled();
  });

  it('refuses a membership store it cannot lock', async () => {
    await expect(
      lockLearnerYears({ enrolment_memberships: {} as never }, 'tenant', [a]),
    ).rejects.toThrow('needs a transaction client');
  });
});
