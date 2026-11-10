import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PlatformSystemService } from './platform-system.service';
import { CUSTODY_NOT_EVALUATED } from '../common/session-custody/session-custody-readiness.service';

const HEALTH = { database: 'healthy', storage: 'healthy', functions: 'healthy', lastChecked: 'x' };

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
    const block = { ...CUSTODY_NOT_EVALUATED, evaluated: true, profileVersion: 2, activationAllowed: true };
    const svc = build({ getCustodyBlock: jest.fn().mockResolvedValue(block) });
    await expect(svc.getSystemHealth()).resolves.toEqual({ ...HEALTH, custody: block });
  });

  it('reports "not evaluated" when the readiness service is not wired', async () => {
    await expect(build().getSystemHealth()).resolves.toEqual({
      ...HEALTH,
      custody: CUSTODY_NOT_EVALUATED,
    });
    expect(CUSTODY_NOT_EVALUATED).toMatchObject({ accepted: false, evaluated: false, activationAllowed: false });
  });

  it('the public /health probes gain no custody, parameter or legacy-column field', () => {
    for (const file of ['health.controller.ts', 'health-admin.controller.ts']) {
      const src = readFileSync(join(__dirname, '..', 'common', file), 'utf8');
      expect(src).not.toMatch(/custody|session-custody|security_profile|legacy_credential/i);
    }
  });
});
