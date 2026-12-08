import { readFileSync } from 'node:fs';
import {
  inspectProductionBoot,
  resolveProductionBootSource,
} from './production-boot-policy.loader';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { response, type Response } from 'express';
import { HealthController } from '../common/health.controller';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';

jest.mock('node:fs', () => ({
  ...jest.requireActual('node:fs'),
  readFileSync: jest.fn(),
}));

const signer = testSigner('disposable-owner');
const bytes = JSON.stringify(
  testPolicy([
    { signer, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'] },
  ]),
);
const env = {
  NODE_ENV: 'production',
  BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'test-instance-1',
  BRIGHTPATH_RELEASE_ENVIRONMENT: 'local-test',
  BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: '/protected/public-boot-policy.json',
  BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: sha256Digest(bytes),
};
const probe = () => ({ observe: jest.fn(() => testObservation()) });

describe('production boot candidate inspection (not owner approval)', () => {
  beforeEach(() => jest.mocked(readFileSync).mockReturnValue(bytes));
  afterEach(() => jest.clearAllMocks());

  it('missing material retains the uninstalled source', () => {
    expect(inspectProductionBoot({ NODE_ENV: 'production' }).findings).toEqual([
      'BOOT_POLICY_NOT_INSTALLED',
    ]);
    expect(resolveProductionBootSource({})).toMatchObject({
      policy_bytes: null,
      observation: null,
    });
  });

  it.each(['', 'sha256:bad'])(
    'invalid pin %s is refused before reading',
    (pin) => {
      expect(
        inspectProductionBoot({
          ...env,
          BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: pin,
        }).findings,
      ).toEqual(['PRODUCTION_BOOT_INSTALLATION_INVALID']);
      expect(readFileSync).not.toHaveBeenCalled();
    },
  );

  it('relative path is refused', () => {
    expect(
      inspectProductionBoot({
        ...env,
        BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE: 'policy.json',
      }).findings,
    ).toEqual(['PRODUCTION_BOOT_INSTALLATION_INVALID']);
  });

  it('unreadable policy fails closed', () => {
    jest.mocked(readFileSync).mockImplementation(() => {
      throw new Error('unreadable');
    });
    expect(inspectProductionBoot(env).findings).toEqual([
      'PRODUCTION_BOOT_POLICY_UNREADABLE',
    ]);
  });

  it('tampered pin is refused before observing', () => {
    const measured = probe();
    expect(
      inspectProductionBoot(
        {
          ...env,
          BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: sha256Digest('tampered'),
        },
        measured,
      ).findings,
    ).toEqual(['BOOT_POLICY_ANCHOR_MISMATCH']);
    expect(measured.observe).not.toHaveBeenCalled();
  });

  it('serialized policy values never substitute for a runtime observation', () => {
    expect(inspectProductionBoot(env).findings).toEqual([
      'PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE',
    ]);
  });

  it('failed store/audit observation remains denied', () => {
    expect(
      inspectProductionBoot(env, {
        observe() {
          throw new Error('store/audit unavailable');
        },
      }).findings,
    ).toEqual(['PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE']);
  });

  it('invalid authoritative clock remains denied', () => {
    expect(
      inspectProductionBoot(env, {
        observe: () => testObservation({ clock_skew_ms: null }),
      }).findings,
    ).toContain('CLOCK_UNAVAILABLE');
  });

  it('deployment target comes from protected runtime identity, not the probe', () => {
    expect(
      inspectProductionBoot(
        { ...env, BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'other-instance' },
        probe(),
      ).findings,
    ).toContain('DEPLOYMENT_TARGET_NOT_BOUND');
  });

  it('tampered TCB observation fails verification', () => {
    expect(
      inspectProductionBoot(env, {
        observe: () => testObservation({ tcb_digests: {} }),
      }).findings.some((f) => f.startsWith('TCB_COMPONENT_MISSING:')),
    ).toBe(true);
  });

  it.each([
    'RELEASE_BOOT_POLICY_FILE',
    'RELEASE_BOOT_POLICY_SHA256',
    'RELEASE_PROFILE_MANIFEST_FILE',
    'RELEASE_ENVIRONMENT_ID',
  ])('restricted runtime rejects even empty staging variable %s', (name) => {
    expect(() => inspectProductionBoot({ ...env, [name]: '' })).toThrow(
      'Staging release authority refused in restricted runtime',
    );
  });

  it('valid disposable production-format candidate without a boot-installation receipt stays uninstalled', () => {
    const result = inspectProductionBoot(env, probe());
    expect(result.findings).toEqual(['BOOT_RECEIPT_MISSING']);
    expect(result.source).toMatchObject({
      policy_bytes: null,
      anchor_digest: null,
      observation: null,
      artifact_manifest_digest: null,
    });
  });

  it('owner-locked candidate denies product admission before touching the store', async () => {
    const store = Object.create(ReleaseAuthorityStore.prototype);
    const snapshot = jest.spyOn(store, 'snapshot');
    const gate = new ReleaseAuthorityGate(
      store,
      inspectProductionBoot(env, probe()).source,
    );
    const context = new ExecutionContextHost([
      { method: 'GET', route: { path: '/api/v1/widgets' } },
    ]);
    await expect(gate.admitRestricted(context)).rejects.toMatchObject({
      status: 503,
    });
    expect(snapshot).not.toHaveBeenCalled();
  });

  it('owner-locked production candidate keeps readiness and product response at 503', async () => {
    const originalEnvironment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const prisma: PrismaService = Object.create(PrismaService.prototype);
      jest.spyOn(prisma, '$queryRaw').mockResolvedValue([{ ready: 1 }]);
      const cache: CacheService = Object.create(CacheService.prototype);
      jest.spyOn(cache, 'isAvailable').mockReturnValue(true);
      const res: Response = Object.create(response);
      const status = jest.spyOn(res, 'status').mockReturnValue(res);
      const health = await new HealthController(
        prisma,
        cache,
        cronAuthenticationHealth,
      ).getDetailedHealth(res);
      expect(health.checks.releaseAuthority.status).toBe('down');
      expect(status).toHaveBeenCalledWith(503);
      const store: ReleaseAuthorityStore = Object.create(
        ReleaseAuthorityStore.prototype,
      );
      const gate = new ReleaseAuthorityGate(
        store,
        inspectProductionBoot(env, probe()).source,
      );
      await expect(
        gate.admitRestricted(new ExecutionContextHost([{}])),
      ).rejects.toMatchObject({ status: 503 });
    } finally {
      if (originalEnvironment === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalEnvironment;
    }
  });
});
