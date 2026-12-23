import { securityIntentConflict } from '../../security-ops/security-governance-conflict.helper';
import { GovernedFakeDb, refusalOf } from './governed-fake-db.spec-helper';
import {
  applyOnce,
  governedPageLimit,
  intentConflict,
  pageByField,
  requireNamedApprover,
  requirePlatformOperator,
} from './governed-record.helper';

const lost = () =>
  Promise.reject(Object.assign(new Error('lost'), { code: 'P2002' }));
const row = { request_digest: 'same' };

describe('feature 33 FR-016 one write is applied once', () => {
  it('AC5 answers the loser of a concurrent twin from the winner', async () => {
    const find = jest
      .fn<Promise<typeof row | null>, []>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    const collided = jest.fn<Promise<never>, []>();
    await expect(
      applyOnce({ digest: 'same', find, effect: lost, collided }),
    ).resolves.toBe(row);
    expect(collided).not.toHaveBeenCalled();
  });

  it('refuses a twin that carried a different request', async () => {
    const find = jest
      .fn<Promise<typeof row | null>, []>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    expect(
      await refusalOf(
        applyOnce({
          digest: 'other',
          find,
          effect: lost,
          collided: intentConflict,
        }),
      ),
    ).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' });
  });

  it('rethrows any other failure and writes nothing twice', async () => {
    const effect = () => Promise.reject(new Error('down'));
    await expect(
      applyOnce({
        digest: 'same',
        find: () => Promise.resolve(null),
        effect,
        collided: intentConflict,
      }),
    ).rejects.toThrow('down');
  });

  it.each([intentConflict, securityIntentConflict])(
    'refuses an intent id that belongs to another request (%p)',
    async (collided) => {
      expect(
        await refusalOf(
          applyOnce({
            digest: 'same',
            find: () => Promise.resolve(null),
            effect: lost,
            collided,
          }),
        ),
      ).toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        status: 409,
      });
    },
  );
});

describe('feature 33 FR-016 only a plain true admits (F7)', () => {
  // A binding over an untyped source can answer anything at run time.
  const answer = (json: string) => () => Promise.resolve(JSON.parse(json));

  it.each(['"false"', '"no"', '1', '{}'])(
    'refuses a school approver port that answers %s',
    async (json) => {
      expect(
        await refusalOf(
          requireNamedApprover(
            { isNamedApprover: answer(json) },
            'school',
            'security.entry_procedure',
            'person',
          ),
        ),
      ).toMatchObject({ code: 'SECURITY.VERSION.APPROVER_REQUIRED' });
    },
  );

  it.each(['draft', 'approve'] as const)(
    'refuses an operator port that answers a string at the %s step',
    async (step) => {
      expect(
        await refusalOf(
          requirePlatformOperator(
            { mayDraft: answer('"no"'), mayApprove: answer('"no"') },
            step,
            'platform.redirect_allowlist',
            'person',
          ),
        ),
      ).toMatchObject({ code: 'SECURITY.VERSION.OPERATOR_REQUIRED' });
    },
  );
});

describe('feature 33 governed lists are bounded (F2)', () => {
  it.each([
    [undefined, 25],
    [1, 1],
    [100, 100],
    [101, 100],
    [100000, 100],
  ])('a page asked for %s holds at most %s', (asked, held) => {
    expect(governedPageLimit(asked)).toBe(held);
  });

  it('asks storage for one row past the cap, whatever the caller asks', async () => {
    const taken: number[] = [];
    await pageByField(
      { limit: 1000 },
      'created_at',
      () => Promise.resolve(null),
      (_after, _orderBy, take) => {
        taken.push(take);
        return Promise.resolve([]);
      },
    );
    expect(taken).toEqual([101]);
  });
});

describe('the governed fake database', () => {
  it('gives its transaction back when a spy on it is restored', async () => {
    const db = new GovernedFakeDb();
    const spy = jest.spyOn(db.client, '$transaction').mockImplementation(() => {
      throw new Error('lost');
    });
    expect(() => db.client.$transaction([])).toThrow('lost');
    spy.mockRestore();
    await expect(
      db.client.$transaction(() => Promise.resolve('ran')),
    ).resolves.toBe('ran');
  });
});
