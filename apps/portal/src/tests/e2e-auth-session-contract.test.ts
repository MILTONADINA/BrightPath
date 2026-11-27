import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolvePrincipalCredentials } from '../../e2e/auth-principals';
import { isExpectedProtectedPath } from '../../e2e/authenticated-view';

function withoutComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .join('\n');
}

describe('Playwright auth/session contract', () => {
  it('matches only the requested protected path', () => {
    expect(isExpectedProtectedPath('http://localhost:8080/admin/dashboard', '/admin/dashboard')).toBe(true);
    expect(isExpectedProtectedPath('http://localhost:8080/admin/dashboard/', '/admin/dashboard')).toBe(true);
    expect(isExpectedProtectedPath('http://localhost:8080/auth', '/admin/dashboard')).toBe(false);
    expect(isExpectedProtectedPath('http://localhost:8080/admin', '/admin/dashboard')).toBe(false);
  });

  it('forbids inert Supabase token seeding across every Playwright spec', () => {
    // Repository-wide class guard: enumerate the dynamic e2e corpus so a new
    // sibling cannot reintroduce the shortcut after these nine repairs.
    const root = resolve(process.cwd(), 'e2e');
    const specs = readdirSync(root).filter((name) => name.endsWith('.spec.ts'));
    expect(specs.length).toBeGreaterThanOrEqual(18);

    const offenders = specs.filter((name) => {
      const source = withoutComments(readFileSync(resolve(root, name), 'utf8'));
      return /localStorage\.setItem\(\s*['"`]sb-auth-token['"`]/.test(source);
    });

    expect(offenders).toEqual([]);
  });

  it('requires an explicit credential pair for every role-specific principal', () => {
    const onlyDefault = resolvePrincipalCredentials({
      E2E_USER_EMAIL: 'default@example.test',
      E2E_USER_PASSWORD: 'default-password',
    });

    expect(onlyDefault.default).toEqual({
      email: 'default@example.test',
      password: 'default-password',
    });
    expect(onlyDefault.admin).toBeNull();
    expect(onlyDefault.teacher).toBeNull();
    expect(onlyDefault.parent).toBeNull();
    expect(onlyDefault.student).toBeNull();
    expect(onlyDefault.finance).toBeNull();

    const roleSpecific = resolvePrincipalCredentials({
      E2E_ADMIN_EMAIL: 'admin@example.test',
      E2E_ADMIN_PASSWORD: 'admin-password',
    });
    expect(roleSpecific.default).toBeNull();
    expect(roleSpecific.admin).toEqual({
      email: 'admin@example.test',
      password: 'admin-password',
    });
  });

  it('gives the shared admin principal the seeded synthetic TOTP factor only for the seeded account', () => {
    const seed = {
      SYNTH_ADMIN_EMAIL: 'synthetic.admin@example.org',
      SYNTH_ADMIN_PASSWORD: 'seed-admin-password',
      SYNTH_ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXP',
    };
    expect(resolvePrincipalCredentials({}, seed).admin).toEqual({
      email: 'synthetic.admin@example.org',
      password: 'seed-admin-password',
      totpSecret: 'JBSWY3DPEHPK3PXP',
    });
    expect(
      resolvePrincipalCredentials(
        { E2E_ADMIN_EMAIL: 'synthetic.admin@example.org', E2E_ADMIN_PASSWORD: 'env-password' },
        seed,
      ).admin,
    ).toEqual({ email: 'synthetic.admin@example.org', password: 'env-password', totpSecret: 'JBSWY3DPEHPK3PXP' });
    expect(
      resolvePrincipalCredentials(
        { E2E_ADMIN_EMAIL: 'admin@example.test', E2E_ADMIN_PASSWORD: 'admin-password' },
        seed,
      ).admin,
    ).toEqual({ email: 'admin@example.test', password: 'admin-password' });
    const { SYNTH_ADMIN_TOTP_SECRET: _secret, ...noFactor } = seed;
    expect(resolvePrincipalCredentials({}, noFactor).admin).toBeNull();
  });

  it('rejects incomplete credential pairs instead of partially authenticating', () => {
    const credentials = resolvePrincipalCredentials({
      E2E_ADMIN_EMAIL: 'admin@example.test',
      E2E_TEACHER_PASSWORD: 'teacher-password',
    });

    expect(credentials.admin).toBeNull();
    expect(credentials.teacher).toBeNull();
  });
});
