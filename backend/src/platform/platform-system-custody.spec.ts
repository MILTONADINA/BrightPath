import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PlatformSystemService } from './platform-system.service';
import { CUSTODY_NOT_EVALUATED } from '../common/session-custody/session-custody-readiness.service';
import { HealthController } from '../common/health.controller';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import { HealthAdminController } from '../common/health-admin.controller';

const HEALTH = {
  database: 'healthy',
  storage: 'healthy',
  functions: 'healthy',
  lastChecked: 'x',
};

function build(custody?: { getCustodyBlock: jest.Mock }) {
  const auditJobs = { getSystemHealth: jest.fn().mockResolvedValue(HEALTH) };
  const settings = { cache: {} };
  return new PlatformSystemService(
    auditJobs as never,
    {} as never,
    settings as never,
    {} as never,
    custody as never,
  );
}

describe('BPA-SESSION-CUSTODY operator readiness: custody block on /platform/system/health', () => {
  it('adds the custody block (counts and version only) to the operator health response', async () => {
    const block = {
      ...CUSTODY_NOT_EVALUATED,
      evaluated: true,
      profileVersion: 2,
      activationAllowed: true,
    };
    const svc = build({ getCustodyBlock: jest.fn().mockResolvedValue(block) });
    await expect(svc.getSystemHealth()).resolves.toEqual({
      ...HEALTH,
      custody: block,
    });
  });

  it('reports "not evaluated" when the readiness service is not wired', async () => {
    await expect(build().getSystemHealth()).resolves.toEqual({
      ...HEALTH,
      custody: CUSTODY_NOT_EVALUATED,
    });
    expect(CUSTODY_NOT_EVALUATED).toMatchObject({
      accepted: false,
      evaluated: false,
      activationAllowed: false,
    });
  });

  it('the public /health probes gain no custody, parameter or legacy-column field', () => {
    for (const src of [
      readFileSync(
        join(__dirname, '..', 'common', 'health.controller.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, '..', 'common', 'health-admin.controller.ts'),
        'utf8',
      ),
    ]) {
      expect(src).not.toMatch(
        /custody|session-custody|security_profile|legacy_credential/i,
      );
    }
  });

  it('behaviour: the public and admin health responses carry no custody, profile or legacy-credential key', async () => {
    const forbidden = /custody|security_profile|legacy_credential/i;
    const keysOf = (node: unknown, out: string[] = []): string[] => {
      if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
          out.push(key);
          keysOf(value, out);
        }
      }
      return out;
    };
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
    };
    const cache = { isAvailable: jest.fn().mockReturnValue(true) };
    const health = new HealthController(
      prisma as never,
      cache as never,
      cronAuthenticationHealth,
    );
    const liveness = health.getHealth();
    expect(Object.keys(liveness).sort()).toEqual(['status', 'timestamp']);
    const detailed = await health.getDetailedHealth({
      status: jest.fn(),
    } as never);
    expect(detailed.checks.database).toEqual({ status: 'up' });
    const admin = new HealthAdminController(prisma as never, cache as never);
    const rls = await admin.checkRlsPolicies();
    expect(rls.total).toBeGreaterThan(0);
    for (const body of [liveness, detailed, rls]) {
      expect(keysOf(body).filter((key) => forbidden.test(key))).toEqual([]);
    }
  });
});
