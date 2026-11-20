import { SessionElevationStore } from './session-elevation.store';

const REQ = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 1,
  purpose: 'ROLE_GRANT',
} as never;

function storeWith(findFirst: jest.Mock) {
  return new SessionElevationStore({
    session_elevations: { findFirst },
  } as never);
}

describe('SessionElevationStore.decide fallback', () => {
  it('scopes the lookup to tenant, user, session and purpose and ignores revoked rows', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    await storeWith(findFirst).decide(REQ, 1_000);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        user_id: 'u1',
        session_id: 's1',
        purpose: 'ROLE_GRANT',
        revoked_at: null,
      },
      orderBy: { granted_at: 'desc' },
    });
  });

  it.each([
    ['prisma P2021', Object.assign(new Error('missing'), { code: 'P2021' })],
    ['postgres 42P01 in message', new Error('error 42P01: undefined_table')],
    [
      'relation does not exist message',
      new Error('relation "session_elevations" does not exist'),
    ],
  ])(
    'treats a missing session_elevations table (%s) as no elevation',
    async (_n, error) => {
      const findFirst = jest.fn().mockRejectedValue(error);
      await expect(storeWith(findFirst).decide(REQ, 1_000)).resolves.toEqual({
        elevated: false,
        reason: 'NONE',
      });
    },
  );

  it('propagates any other store failure instead of failing open', async () => {
    const boom = new Error('connection reset');
    await expect(
      storeWith(jest.fn().mockRejectedValue(boom)).decide(REQ, 1_000),
    ).rejects.toBe(boom);
  });
});
