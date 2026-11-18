import { AuthCeremonyStore } from './auth-ceremony.store';

function setup() {
  const prisma = { $queryRaw: jest.fn() };
  return { prisma, store: new AuthCeremonyStore(prisma as never) };
}
const sqlText = (call: unknown[]) => ((call[0] as { sql: string }).sql);

describe('AuthCeremonyStore', () => {
  const issueInput = {
    purpose: 'password_recovery' as never,
    subjectUserId: 'u',
    tokenHash: 'h',
    origin: 'o',
    ttlSeconds: 60,
  };

  it('issue supersedes pending artifacts then inserts', async () => {
    const { prisma, store } = setup();
    const exp = new Date();
    prisma.$queryRaw.mockResolvedValueOnce(0).mockResolvedValueOnce([{ expires_at: exp }]);
    await expect(store.issue(issueInput)).resolves.toBe(exp);
    expect(sqlText(prisma.$queryRaw.mock.calls[0])).toContain("SET outcome = 'superseded'");
    expect(sqlText(prisma.$queryRaw.mock.calls[1])).toContain('INSERT INTO public.auth_ceremonies');
  });

  it('issue fails closed when no row returns or the query throws', async () => {
    const { prisma, store } = setup();
    prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(store.issue(issueInput)).rejects.toBeDefined();
    prisma.$queryRaw.mockRejectedValueOnce(new Error('x'));
    await expect(store.issue(issueInput)).rejects.toBeDefined();
  });

  it('find, attempt return the row or null', async () => {
    const { prisma, store } = setup();
    const row = { id: 'c' };
    prisma.$queryRaw.mockResolvedValueOnce([row]).mockResolvedValueOnce([]);
    await expect(store.find('h', 'p' as never)).resolves.toBe(row);
    await expect(store.find('h', 'p' as never)).resolves.toBeNull();
    prisma.$queryRaw.mockResolvedValueOnce([row]).mockResolvedValueOnce([]);
    const a = { tokenHash: 'h', purpose: 'p' as never, origin: 'o', attemptLimit: 3 };
    await expect(store.attempt(a)).resolves.toBe(row);
    await expect(store.attempt(a)).resolves.toBeNull();
    expect(prisma.$queryRaw.mock.calls[2][0].values).toEqual(['h', 'p', 'o', 3]);
  });

  it('claim and settle report CAS winners only', async () => {
    const { prisma, store } = setup();
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'c' }]).mockResolvedValueOnce([]);
    await expect(store.claim('c', 'i')).resolves.toBe(true);
    await expect(store.claim('c', 'i')).resolves.toBe(false);
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'c' }]) };
    await expect(store.settle('c', 'i', 'completed', tx as never)).resolves.toBe(true);
    expect(tx.$queryRaw).toHaveBeenCalled();
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(store.settle('c', 'i', 'indeterminate')).resolves.toBe(false);
  });

  it('release and event write through', async () => {
    const { prisma, store } = setup();
    prisma.$queryRaw.mockResolvedValue(1);
    await store.release('c', 'i');
    await store.event({ ceremonyId: null, subjectUserId: 'u', kind: 'k' });
    expect(sqlText(prisma.$queryRaw.mock.calls[0])).toContain('claimed_at = NULL');
    expect(sqlText(prisma.$queryRaw.mock.calls[1])).toContain('auth_ceremony_events');
  });
});
