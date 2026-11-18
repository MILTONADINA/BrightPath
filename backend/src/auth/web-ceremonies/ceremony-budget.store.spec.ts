import { CeremonyBudgetStore } from './ceremony-budget.store';
import { ceremonyUnavailable, mfaBudgetExhausted } from './ceremony-errors.helper';

const NOW = 1_700_000_000_000;

function setup() {
  const t = {
    create: jest.fn().mockResolvedValue({ id: 'r-1' }),
    count: jest.fn().mockResolvedValue(1),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return { t, store: new CeremonyBudgetStore({ bff_ceremony_failures: t } as never) };
}

describe('CeremonyBudgetStore', () => {
  it('reserves within the window and counts per principal and purpose', async () => {
    const { t, store } = setup();
    await expect(store.reserve('u', 'MFA_ENROLL' as never, NOW)).resolves.toBe('r-1');
    expect(t.count.mock.calls[0][0].where).toEqual({
      user_id: 'u',
      purpose: 'MFA_ENROLL',
      occurred_at: { gt: new Date(NOW - 900_000) },
    });
  });

  it('allows exactly the limit', async () => {
    const { t, store } = setup();
    t.count.mockResolvedValue(3);
    await expect(store.reserve('u', 'MFA_ENROLL' as never, NOW)).resolves.toBe('r-1');
  });

  it('releases the reservation and throws 429 above the limit', async () => {
    const { t, store } = setup();
    t.count.mockResolvedValue(4);
    await expect(store.reserve('u', 'MFA_ENROLL' as never, NOW)).rejects.toMatchObject({
      code: mfaBudgetExhausted().code,
    });
    expect(t.deleteMany).toHaveBeenCalledWith({ where: { id: 'r-1', status: 'RESERVED' } });
  });

  it('fails closed when the store errors', async () => {
    const { t, store } = setup();
    t.create.mockRejectedValue(new Error('x'));
    await expect(store.reserve('u', 'MFA_ENROLL' as never, NOW)).rejects.toMatchObject({
      code: ceremonyUnavailable().code,
    });
  });

  it('release and fail are best effort', async () => {
    const { t, store } = setup();
    t.deleteMany.mockRejectedValue(new Error('x'));
    t.updateMany.mockRejectedValueOnce(new Error('x'));
    await expect(store.release('r')).resolves.toBeUndefined();
    await expect(store.fail('r')).resolves.toBeUndefined();
    await store.fail('r');
    expect(t.updateMany).toHaveBeenLastCalledWith({ where: { id: 'r' }, data: { status: 'FAILED' } });
  });
});
