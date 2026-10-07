import { Test } from '@nestjs/testing';
import { ReleaseAuthorityModule } from './release-authority.module';
import {
  PRODUCTION_RELEASE_AUTHORITY_SOURCES,
  RELEASE_AUTHORITY_SOURCES,
  deploymentIdentityFromPlatform,
} from './release-authority-sources';
import { ReleaseEnvelopeService } from './release-envelope.service';
import { NO_TRUST_ROOT } from './release-trust';

/** INV-AUTHZ-032: the fixed production wiring of the release envelope. */
describe('release authority sources (INV-AUTHZ-032)', () => {
  const originalEnvironment = { ...process.env };
  afterEach(() => {
    process.env = { ...originalEnvironment };
  });

  it('has no trust root and no durable control plane in production', async () => {
    expect(PRODUCTION_RELEASE_AUTHORITY_SOURCES.bootPolicy()).toBe(
      NO_TRUST_ROOT,
    );
    await expect(
      PRODUCTION_RELEASE_AUTHORITY_SOURCES.controlPlaneSnapshot(),
    ).resolves.toBeNull();
    expect(PRODUCTION_RELEASE_AUTHORITY_SOURCES.now()).toBeInstanceOf(Date);
    expect(Object.isFrozen(PRODUCTION_RELEASE_AUTHORITY_SOURCES)).toBe(true);
  });

  it('reads deployment identity only from the Vercel system variables', () => {
    process.env.VERCEL_ENV = 'production';
    process.env.VERCEL_PROJECT_ID = 'prj_abc';
    process.env.VERCEL_GIT_COMMIT_SHA = 'A'.repeat(40);
    expect(PRODUCTION_RELEASE_AUTHORITY_SOURCES.deploymentIdentity()).toEqual({
      vercelEnv: 'production',
      projectId: 'prj_abc',
      commitSha: 'a'.repeat(40),
    });
  });

  it.each([
    ['no environment', {}],
    [
      'no project',
      { VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40) },
    ],
    ['no commit', { VERCEL_ENV: 'production', VERCEL_PROJECT_ID: 'prj_abc' }],
    [
      'a short commit',
      {
        VERCEL_ENV: 'production',
        VERCEL_PROJECT_ID: 'prj_abc',
        VERCEL_GIT_COMMIT_SHA: 'abc',
      },
    ],
    [
      'a blank environment',
      {
        VERCEL_ENV: '  ',
        VERCEL_PROJECT_ID: 'prj_abc',
        VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40),
      },
    ],
  ])('has no identity with %s', (_label, environment) => {
    expect(deploymentIdentityFromPlatform(environment)).toBeNull();
  });

  it('wires exactly the production sources into the global module', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ReleaseAuthorityModule],
    }).compile();
    expect(moduleRef.get(RELEASE_AUTHORITY_SOURCES)).toBe(
      PRODUCTION_RELEASE_AUTHORITY_SOURCES,
    );
    expect(moduleRef.get(ReleaseEnvelopeService)).toBeInstanceOf(
      ReleaseEnvelopeService,
    );
    await moduleRef.close();
  });
});
