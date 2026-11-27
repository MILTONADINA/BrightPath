import {
  recordSessionElevation,
  revokeSubjectElevations,
} from './mfa-elevation.helper';

const input = { subjectId: 's', sessionId: 'sess', factorId: 'f' } as any;
const db = (impl: jest.Mock) => ({ $queryRaw: impl }) as any;

describe('mfa elevation provider/db failures are ceremony-unavailable', () => {
  it('recordSessionElevation answers the compare-and-swap boolean', async () => {
    await expect(
      recordSessionElevation(
        db(jest.fn().mockResolvedValue([{ ok: true }])),
        input,
      ),
    ).resolves.toBe(true);
    await expect(
      recordSessionElevation(
        db(jest.fn().mockResolvedValue([{ ok: false }])),
        input,
      ),
    ).resolves.toBe(false);
  });

  it.each([
    ['a database error', jest.fn().mockRejectedValue(new Error('db'))],
    ['a non-array result', jest.fn().mockResolvedValue({})],
    ['several rows', jest.fn().mockResolvedValue([{ ok: true }, { ok: true }])],
    ['a non-boolean verdict', jest.fn().mockResolvedValue([{ ok: 'yes' }])],
  ])('recordSessionElevation fails closed on %s', async (_l, impl) => {
    await expect(recordSessionElevation(db(impl), input)).rejects.toMatchObject(
      {
        response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
      },
    );
  });

  it('revokeSubjectElevations fails closed when the drop cannot run', async () => {
    await expect(
      revokeSubjectElevations(db(jest.fn().mockResolvedValue([])), 's'),
    ).resolves.toBeUndefined();
    await expect(
      revokeSubjectElevations(
        db(jest.fn().mockRejectedValue(new Error('db'))),
        's',
      ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
    });
  });
});
