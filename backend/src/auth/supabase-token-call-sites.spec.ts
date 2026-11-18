// INV-VERIFY-024-CLASS: Enumerates every production backend source file to prove exactly one jsonwebtoken verification boundary.
// INV-VERIFY-024-TOPOLOGY: Verifies textual delegation wiring from the guards and strategy to the shared verifier helpers.
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { sign } from 'jsonwebtoken';
import {
  resolveAuthenticatedTenantId,
  resolveAuthenticatedPrincipal,
  resolveAuthenticatedUserId,
} from '../common/guards/subscription-tenant-resolver';

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(path)
      : path.endsWith('.ts') && !path.endsWith('.spec.ts')
        ? [path]
        : [];
  });
}

describe('shared verifier call-site contract', () => {
  it('leaves exactly one production JWT-library verification boundary', () => {
    const source = join(__dirname, '..');
    const boundaries = sourceFiles(source)
      .filter((file) =>
        /from ['"]jsonwebtoken['"]/.test(readFileSync(file, 'utf8')),
      )
      .map((file) => relative(source, file));
    expect(boundaries).toEqual(['auth/supabase-token-verification.helper.ts']);
    const strategy = readFileSync(
      join(__dirname, 'supabase.strategy.ts'),
      'utf8',
    );
    expect(strategy).toContain('await verifyRequestBearer(request)');
    expect(strategy).toContain(
      'await verifyBffProviderToken(token, this.#tokenSettings)',
    );
    const resolver = readFileSync(
      join(source, 'common/guards/subscription-tenant-resolver.ts'),
      'utf8',
    );
    expect(resolver).toContain('await verifyRequestBearer(request)');
    expect(resolver).not.toContain('verifySupabaseToken');
    // FR-014: the MFA and forced-password guards read the ONE request
    // snapshot, whose principal resolver delegates to the same verifier.
    const snapshot = readFileSync(
      join(source, 'auth/request-authorization-snapshot.helper.ts'),
      'utf8',
    );
    expect(snapshot).toContain('await verifyRequestBearer(request)');
    expect(snapshot).not.toContain('verifySupabaseToken');
    for (const [file, call] of [
      [
        'auth/mfa-policy.guard.ts',
        'await requestAuthorizationSnapshot(this.prisma, request)',
      ],
      [
        'auth/must-change-password.guard.ts',
        'await requestAuthorizationSnapshot(this.prisma, request)',
      ],
      [
        'common/guards/app-throttler.guard.ts',
        'await resolveAuthenticatedUserId(req)',
      ],
    ])
      expect(readFileSync(join(source, file), 'utf8')).toContain(call);
  });
  it('resolves tenant, principal and throttle identity from an ES256 token without a secret using one cached fetch', async () => {
    const previous = { ...process.env };
    const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const url = 'https://resolver-unit.supabase.co';
    process.env.SUPABASE_URL = url;
    delete process.env.SUPABASE_JWT_SECRET;
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          keys: [
            {
              ...pair.publicKey.export({ format: 'jwk' }),
              kid: 'resolver',
              alg: 'ES256',
            },
          ],
        }),
      ),
    );
    const token = sign(
      { sub: 'verified-user', session_id: 'session', role: 'authenticated' },
      pair.privateKey,
      {
        algorithm: 'ES256',
        keyid: 'resolver',
        issuer: `${url}/auth/v1`,
        audience: 'authenticated',
        expiresIn: 300,
      },
    );
    // One request object: all three resolvers share one verification.
    const incoming = { headers: { authorization: `Bearer ${token}` } };
    const request = () => incoming;
    const profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'verified-tenant' }),
    };
    try {
      await expect(
        resolveAuthenticatedTenantId({ profiles } as never, request()),
      ).resolves.toBe('verified-tenant');
      await expect(resolveAuthenticatedPrincipal(request())).resolves.toEqual({
        status: 'verified',
        userId: 'verified-user',
        sessionId: 'session',
      });
      await expect(resolveAuthenticatedUserId(request())).resolves.toBe(
        'verified-user',
      );
      expect(profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'verified-user' },
        select: { tenant_id: true },
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      process.env = previous;
      fetchMock.mockRestore();
    }
  });
});
