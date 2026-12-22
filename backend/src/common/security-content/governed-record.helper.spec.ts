import { securityIntentConflict } from '../../security-ops/security-governance-conflict.helper';
import { refusalOf } from './governed-fake-db.spec-helper';
import { applyOnce, intentConflict } from './governed-record.helper';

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
