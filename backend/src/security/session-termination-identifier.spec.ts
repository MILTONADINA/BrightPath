import { SecuritySessionsService } from './security-sessions.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * user_sessions has TWO identifiers and they are not interchangeable:
 *   id            String @id @default(dbgenerated("gen_random_uuid()"))
 *   session_token String            <- holds Supabase's `session_id` JWT claim
 *
 * Passing the CLAIM to the id-keyed filter builds `id: { not: <a token> }`,
 * which excludes NOTHING — so the caller's own row is deactivated and
 * SupabaseStrategy 401s their very next request. That is what shipped on the
 * password-change path, where the portal sends no body at all and the JWT-claim
 * fallback therefore fired for every real user.
 */
describe('session termination — identifier kinds are not interchangeable', () => {
  const makePrisma = () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    // ADR-012 F18: the end runs in a transaction with its custody row.
    const client: Record<string, unknown> = {
      user_sessions: { updateMany },
      $executeRaw: jest.fn().mockResolvedValue(0),
    };
    client.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work(client),
    );
    return {
      prisma: client as unknown as PrismaService,
      updateMany,
    };
  };

  it('the id-keyed method filters on the PRIMARY KEY', async () => {
    const { prisma, updateMany } = makePrisma();
    const svc = new SecuritySessionsService(prisma);

    await svc.executeTerminateAllOtherSessions('u-1', 'row-uuid-1');

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: 'u-1',
          id: { not: 'row-uuid-1' },
        }),
      }),
    );
  });

  it('the token-keyed method filters on session_token, NOT id', async () => {
    const { prisma, updateMany } = makePrisma();
    const svc = new SecuritySessionsService(prisma);

    await svc.executeTerminateAllOtherSessionsByToken('u-1', 'jwt-claim-9');

    const where = updateMany.mock.calls[0][0].where;
    expect(where.session_token).toEqual({ not: 'jwt-claim-9' });
    // The crux: filtering the claim on `id` would exclude no row at all, so the
    // caller's own session would be deactivated.
    expect(where.id).toBeUndefined();
  });

  it('both only ever deactivate rows that are currently active', async () => {
    const { prisma, updateMany } = makePrisma();
    const svc = new SecuritySessionsService(prisma);

    await svc.executeTerminateAllOtherSessionsByToken('u-1', 'tok');
    await svc.executeTerminateAllOtherSessions('u-1', 'row');

    expect(Array.from(updateMany.mock.calls).length).toBeGreaterThan(0);
    for (const call of updateMany.mock.calls) {
      expect(call[0].where.is_active).toBe(true);
      expect(call[0].data).toEqual(
        expect.objectContaining({ is_active: false }),
      );
    }
  });
});
