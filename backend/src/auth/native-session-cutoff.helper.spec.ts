import { UnauthorizedException } from '@nestjs/common';
import { cutNativeSession } from './native-session-cutoff.helper';

/**
 * The cutoff's two outputs are the whole contract with its caller: `first`
 * decides whether the ending custody event is appended (INV-SEC-088) and
 * `providerPending` decides whether the provider revocation is still owed.
 * Each is pinned here for every input row shape, so a flipped literal or
 * operator in either expression fails a named case.
 */
const SCOPE = {
  userId: '2b000000-0000-4000-8000-00000000002b',
  tenantId: '0a000000-0000-4000-8000-00000000000a',
  providerSessionId: 'provider-session-1',
};
const SESSION_ID = '3a000000-0000-4000-8000-00000000003a';

function txOf(
  before: Array<{ ended: boolean }>,
  capability: Array<{ provider_pending: boolean }>,
) {
  const answers: unknown[][] = [before, capability];
  const executed: string[] = [];
  const tx = {
    $queryRaw: jest.fn(async () => answers.shift() ?? []),
    $executeRaw: jest.fn(async (strings: TemplateStringsArray) => {
      executed.push(strings.join('?'));
      return 1;
    }),
  };
  return { tx, executed };
}

const denied = () => new UnauthorizedException('denied');

async function cut(
  before: Array<{ ended: boolean }>,
  capability: Array<{ provider_pending: boolean }>,
) {
  const { tx, executed } = txOf(before, capability);
  const result = await cutNativeSession(tx as never, SCOPE, SESSION_ID, denied);
  return { result, tx, executed };
}

describe('cutNativeSession first / providerPending', () => {
  it('the transition that ends a live session is first', async () => {
    const { result } = await cut([{ ended: false }], []);
    expect(result.first).toBe(true);
  });

  it('a replay over an already ended session is not first', async () => {
    const { result } = await cut([{ ended: true }], []);
    expect(result.first).toBe(false);
  });

  it('no capability row means the provider revocation is still pending', async () => {
    const { result } = await cut([{ ended: false }], []);
    expect(result.providerPending).toBe(true);
  });

  it('a capability row the provider has not confirmed is pending', async () => {
    const { result } = await cut(
      [{ ended: false }],
      [{ provider_pending: true }],
    );
    expect(result.providerPending).toBe(true);
  });

  it('a capability row the provider confirmed is not pending', async () => {
    const { result } = await cut(
      [{ ended: false }],
      [{ provider_pending: false }],
    );
    expect(result.providerPending).toBe(false);
  });

  it('the two outputs are independent: a replay can still owe the provider', async () => {
    expect(
      (await cut([{ ended: true }], [{ provider_pending: true }])).result,
    ).toEqual({ first: false, providerPending: true });
    expect(
      (await cut([{ ended: false }], [{ provider_pending: false }])).result,
    ).toEqual({ first: true, providerPending: false });
  });

  it('ends the session row before it consumes the capability', async () => {
    const { executed, tx } = await cut([{ ended: false }], []);
    expect(executed).toHaveLength(1);
    expect(executed[0]).toContain('UPDATE public.user_sessions');
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
  });

  it.each([[[]], [[{ ended: false }, { ended: false }]]])(
    'a session that is not exactly one row is denied and nothing is written (%j)',
    async (rows) => {
      const { tx } = txOf(rows, []);
      await expect(
        cutNativeSession(tx as never, SCOPE, SESSION_ID, denied),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(tx.$executeRaw).not.toHaveBeenCalled();
      expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    },
  );
});
