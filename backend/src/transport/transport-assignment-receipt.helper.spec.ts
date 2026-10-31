import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  assertAssignmentIntent,
  readAssignmentIntent,
  recordAssignmentIntent,
} from './transport-assignment-receipt.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const INTENT = '33333333-3333-4333-8333-333333333333';

type Sql = { strings: string[]; values: unknown[] };

/** A db whose raw reads answer the queued rows, recording each query. */
function dbWith(...answers: unknown[][]) {
  const queryRaw = jest.fn();
  for (const rows of answers) queryRaw.mockResolvedValueOnce(rows);
  const executeRaw = jest.fn().mockResolvedValue(1);
  return {
    db: { $queryRaw: queryRaw, $executeRaw: executeRaw } as never,
    queryRaw,
    executeRaw,
  };
}
const text = (q: Sql) => q.strings.join('?');

describe('readAssignmentIntent', () => {
  it('reads the receipt inside the actor school and tenant', async () => {
    const receipt = { assignment_id: 'a-1', consent_ref: 'consent-1' };
    const { db, queryRaw } = dbWith([receipt]);
    await expect(readAssignmentIntent(db, TENANT, ORG, INTENT)).resolves.toBe(
      receipt,
    );
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const query: Sql = queryRaw.mock.calls[0][0];
    expect(text(query)).toContain('organization_id =');
    expect(query.values).toEqual([TENANT, ORG, INTENT]);
  });

  it('answers 404 for an intent held by another school, never reading its consent', async () => {
    const { db, queryRaw } = dbWith([], [{ '?column?': 1 }]);
    await expect(
      readAssignmentIntent(db, TENANT, ORG, INTENT),
    ).rejects.toBeInstanceOf(NotFoundException);
    const probe: Sql = queryRaw.mock.calls[1][0];
    expect(text(probe)).not.toContain('consent_ref');
    expect(probe.values).toEqual([TENANT, INTENT]);
  });

  it('is null for an intent no school has used', async () => {
    const { db } = dbWith([], []);
    await expect(
      readAssignmentIntent(db, TENANT, ORG, INTENT),
    ).resolves.toBeNull();
  });
});

describe('recordAssignmentIntent', () => {
  it('appends the receipt with the school and the consent it was given under', async () => {
    const { db, executeRaw } = dbWith();
    await recordAssignmentIntent(db, TENANT, ORG, 'a-1', {
      intentId: INTENT,
      consentRef: 'consent-1',
    });
    expect(executeRaw.mock.calls[0][0].values).toEqual([
      TENANT,
      ORG,
      'a-1',
      INTENT,
      'consent-1',
    ]);
  });
});

describe('assertAssignmentIntent', () => {
  const receipt = { assignment_id: 'a-1', consent_ref: 'consent-1' };

  it('accepts a first use and an exact replay', () => {
    expect(() =>
      assertAssignmentIntent(null, 'a-1', 'consent-1'),
    ).not.toThrow();
    expect(() =>
      assertAssignmentIntent(receipt, 'a-1', 'consent-1'),
    ).not.toThrow();
  });

  it.each([
    ['another seat', 'a-2', 'consent-1'],
    ['changed consent', 'a-1', 'consent-2'],
  ])('refuses %s as an intent conflict', (_label, seat, consent) => {
    expect(() => assertAssignmentIntent(receipt, seat, consent)).toThrow(
      ConflictException,
    );
  });

  it('refuses a legacy receipt with no retained consent', () => {
    expect(() =>
      assertAssignmentIntent(
        { assignment_id: 'a-1', consent_ref: null },
        'a-1',
        'consent-1',
      ),
    ).toThrow(ConflictException);
  });
});
