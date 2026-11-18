/**
 * RELEASE-AUTH-AC-006 / RELEASE-AUTH-AC-007 (local HTTP envelope only),
 * INV-AUTHZ-043: the global ReleaseAdmissionGuard consults the ADR-007 gate,
 * which reads the selected manifest and fence on every request (no positive
 * cache) and rechecks the fence before the first response byte. Production
 * with no installed boot policy, or with no admitted ENABLED manifest, denies.
 */
import { Controller, Get, Post, type ExecutionContext, type INestApplication } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { sha256Digest } from './release-authority-canonical.helper';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey, type SelectableManifest } from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const TARGET_KEY = deploymentTargetKey(TEST_TARGET);
const state = {
  generation: 0n,
  manifests: [] as SelectableManifest[],
  failReads: false,
  reads: 0,
  advanceDuringHandler: false,
};
const fakeStore = {
  snapshot: async (target_key: string) => {
    state.reads += 1;
    if (state.failReads) throw new Error('store down');
    return { target_key, generation: state.generation, manifests: state.manifests };
  },
  generation: async () => state.generation,
};

@Controller('widgets')
class WidgetsController {
  @Get()
  list() {
    // Another instance commits a revocation while this one is mid-request.
    if (state.advanceDuringHandler) state.generation += 1n;
    return { rows: ['secret-row'] };
  }

  @Post(':id')
  make() {
    return { ok: true };
  }
}

@Controller('gadgets')
class UncataloguedController {
  @Get('uncatalogued')
  get() {
    return { ok: true };
  }
}

const owner = testSigner('owner-online-1');
const policyBytes = JSON.stringify(testPolicy([{ signer: owner, roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER'] }]));
const installedBoot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: TEST_CATALOGUE_IDS },
  target: TEST_TARGET,
};
const enabled = (over: Partial<SelectableManifest> = {}): SelectableManifest => ({
  manifest_digest: `sha256:${'e'.repeat(64)}`,
  target_key: TARGET_KEY,
  state: 'ENABLED',
  cohort: null,
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: new Date('2099-01-01T00:00:00Z'),
  enabled_operations: ['backend:GET /api/v1/widgets'],
  ...over,
});

async function appWith(boot: ReleaseAuthorityBootSource): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [WidgetsController, UncataloguedController],
    providers: [
      { provide: ReleaseAuthorityStore, useValue: fakeStore },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_INTERCEPTOR, useClass: ReleaseAuthorityFenceInterceptor },
    ],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

describe('RELEASE-AUTH-AC-006/007 global gate wiring (local HTTP)', () => {
  const original = { ...process.env };
  let installed: INestApplication;
  let uninstalled: INestApplication;

  beforeAll(async () => {
    installed = await appWith(installedBoot);
    uninstalled = await appWith(uninstalledBootSource({}));
  });
  afterAll(async () => {
    process.env = original;
    await installed.close();
    await uninstalled.close();
  });
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    Object.assign(state, { generation: 0n, manifests: [enabled()], failReads: false, reads: 0, advanceDuringHandler: false });
  });

  const expectDenied = (res: request.Response) => {
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('secret-row');
  };

  it('production with no installed boot policy denies even when an ENABLED manifest exists', async () => {
    expectDenied(await request(uninstalled.getHttpServer()).get('/api/v1/widgets'));
    expect(state.reads).toBe(0);
  });

  it('production with no admitted ENABLED manifest denies', async () => {
    state.manifests = [];
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/widgets'));
    state.manifests = [enabled({ state: 'SUSPENDED' })];
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/widgets'));
  });

  it('admits exactly the operation the selected ENABLED manifest enables', async () => {
    const res = await request(installed.getHttpServer()).get('/api/v1/widgets');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ rows: ['secret-row'] });
  });

  it('a catalogued operation the manifest does not enable is denied', async () => {
    expectDenied(await request(installed.getHttpServer()).post('/api/v1/widgets/1'));
  });

  it('a route absent from the deployed catalogue is denied', async () => {
    state.manifests = [enabled({ enabled_operations: ['backend:GET /api/v1/gadgets/uncatalogued'] })];
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/gadgets/uncatalogued'));
  });

  it('a staged cohort profile makes the pre-authentication selection ambiguous, so it denies', async () => {
    state.manifests = [enabled(), enabled({ manifest_digest: `sha256:${'f'.repeat(64)}`, state: 'STAGED', cohort: { cohort_id: 'pilot', revision: 1 } })];
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/widgets'));
  });

  it('caller-supplied selectors cannot admit a disabled operation', async () => {
    expectDenied(
      await request(installed.getHttpServer())
        .post('/api/v1/widgets/1?profile=staged&cohort=pilot')
        .set('x-release-profile', 'everything')
        .send({ catalogue_operation_id: 'backend:GET /api/v1/widgets' }),
    );
  });

  it('durable state is read on every request (no positive cache): revocation applies to the next request', async () => {
    expect((await request(installed.getHttpServer()).get('/api/v1/widgets')).status).toBe(200);
    state.manifests = [];
    state.generation = 1n;
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/widgets'));
    expect(state.reads).toBe(2);
  });

  it('AC-007: a fence advanced between admission and first byte discards the response', async () => {
    state.advanceDuringHandler = true;
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/widgets'));
  });

  it('an unreadable authority store denies (fail closed)', async () => {
    state.failReads = true;
    expectDenied(await request(installed.getHttpServer()).get('/api/v1/widgets'));
  });

  it('a corrupted TCB component or an anchor mismatch denies', async () => {
    const corrupted = await appWith({
      ...installedBoot,
      observation: testObservation({ tcb_digests: { ...testObservation().tcb_digests, MANIFEST_VERIFIER: sha256Digest('x') } }),
    });
    expectDenied(await request(corrupted.getHttpServer()).get('/api/v1/widgets'));
    await corrupted.close();
    const swapped = await appWith({ ...installedBoot, anchor_digest: sha256Digest('other') });
    expectDenied(await request(swapped.getHttpServer()).get('/api/v1/widgets'));
    await swapped.close();
  });

  it('development/test runtimes are unaffected by the gate', async () => {
    process.env.NODE_ENV = 'test';
    state.manifests = [];
    expect((await request(uninstalled.getHttpServer()).post('/api/v1/widgets/1')).status).toBe(201);
  });

  it('a non-HTTP transport is denied by the gate', async () => {
    const gate = installed.get(ReleaseAuthorityGate);
    const rpc = { getType: () => 'rpc' } as unknown as ExecutionContext;
    await expect(gate.admitRestricted(rpc)).rejects.toMatchObject({ status: 503 });
  });
});
