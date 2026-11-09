import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AuthIdentityController } from './auth-identity.controller';
import { findIdentityByUsername } from './auth-identity.helpers';

/**
 * Convergence adjudication repro (module auth). The username lookup fake
 * evaluates the statement's username predicate: canonical when the statement
 * names canonical_username or lower(), exact otherwise.
 */

jest.mock('./auth-reauth-proof.helper', () => ({
  ...jest.requireActual('./auth-reauth-proof.helper'),
  consumeFreshReauthProof: jest.fn(async () => undefined),
}));

describe('adjudication: username conflict maps to a client conflict (contract)', () => {
  it('a unique violation on the tenant username index is a 409, not a 500', async () => {
    let call = 0;
    const tx = {
      $executeRaw: jest.fn(async () => {
        call += 1;
        // 1 = advisory lock, 2 = UPDATE (no row), 3 = INSERT hits the unique index.
        if (call === 3) {
          throw Object.assign(new Error('Unique constraint failed'), {
            code: 'P2010',
            meta: { code: '23505' },
          });
        }
        return 0;
      }),
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<void>) =>
        fn(tx),
      ),
    };
    const ctrl = new AuthIdentityController(prisma as never);
    const err = await ctrl
      .setUsername(
        { user: { sub: 'user-b', tenant_id: 't1' } } as never,
        {
          username: 'Amina',
        } as never,
      )
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
  });
});

describe('adjudication: own username lookup is case-insensitive (contract)', () => {
  it('a user who registered "Amina" is found by "amina"', async () => {
    const stored = {
      id: 'i1',
      user_id: 'user-a',
      tenant_id: 't1',
      username: 'Amina',
      canonical_username: 'amina',
    };
    const prisma = {
      $queryRaw: jest.fn(
        async (strings: TemplateStringsArray, ...values: unknown[]) => {
          const text = strings.join('?');
          const canonical = /canonical_username|lower\(/i.test(text);
          const [userId, username, tenantId] = values as string[];
          const want = canonical ? username.toLowerCase() : username;
          const have = canonical ? stored.canonical_username : stored.username;
          return stored.user_id === userId &&
            stored.tenant_id === tenantId &&
            have === want
            ? [
                {
                  id: stored.id,
                  user_id: stored.user_id,
                  username: stored.username,
                },
              ]
            : [];
        },
      ),
    };
    const row = await findIdentityByUsername(
      prisma as never,
      't1',
      'user-a',
      'amina',
    );
    expect(row).toEqual(expect.objectContaining({ username: 'Amina' }));
  });
});

describe('adjudication: reauth is recorded for the subject in the path (auth-session)', () => {
  it('posting reauth for another user id is refused, not recorded as success', async () => {
    const ctrl = new AuthIdentityController({} as never);
    const outcome = await ctrl
      .triggerReauth(
        { user: { sub: 'caller', tenant_id: 't1', sessionId: 's1' } } as never,
        'someone-else-id',
      )
      .catch((e: unknown) => e);
    expect(outcome).toBeInstanceOf(ForbiddenException);
  });
});
