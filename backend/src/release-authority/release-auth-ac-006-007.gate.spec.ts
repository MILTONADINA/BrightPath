/**
 * RELEASE-AUTH-AC-006 / RELEASE-AUTH-AC-007 (local HTTP envelope only),
 * INV-AUTHZ-043: the global ReleaseAdmissionGuard consults the ADR-007 gate,
 * which reads the selected manifest and fence on every request (no positive
 * cache) and rechecks the fence before the first response byte. Production
 * with no installed boot policy, or with no admitted ENABLED manifest, denies.
 */
import { Readable } from 'stream';
import {
  selectionAssignment,
  selectionBaseline,
  selectionProfileBody as testProfileBody,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import {
  Controller,
  Get,
  Logger,
  Post,
  Res,
  StreamableFile,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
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
import type {
  ExecutionBoundaryDefinition,
  ExecutionIdentity,
} from './release-authority-execution-boundary.helper';
import type { CohortAssignment } from './profile-selector.helper';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from './release-authority.types';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const TARGET_KEY = deploymentTargetKey(TEST_TARGET);
const TENANT = '10000000-0000-4000-8000-00000000000a';
const authenticated = new WeakMap<object, ExecutionIdentity>();
const state = {
  generation: 0n,
  manifests: [] as SelectableManifest[],
  failReads: false,
  reads: 0,
  advanceDuringHandler: false,
  assignments: [] as CohortAssignment[],
  mutations: 0,
};
const fakeStore = {
  snapshot: async (target_key: string) => {
    state.reads += 1;
    if (state.failReads) throw new Error('store down');
    return {
      target_key,
      generation: state.generation,
      manifests: [
        selectionBaseline(ARTIFACT, POLICY_DIGEST, owner),
        ...state.manifests,
      ],
      now: new Date('2026-06-02T00:00:00Z'),
    };
  },
  generation: async () => state.generation,
  cohortAssignments: async () => state.assignments,
};

/** Stands in for SupabaseGuard: a controller guard, so it runs after the global ingress guard. */
class FakeAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (req.headers['x-test-unauthenticated']) return true;
    const tenant = req.headers['x-test-tenant'];
    // Stand-in for installed authentication/current relationship resolution.
    req.user = { tenant_id: tenant || TENANT, school_id: null };
    authenticated.set(req, {
      scope: { kind: 'TENANT', tenant_id: TENANT },
      surface_channel: { surface: 'PORTAL', channel: 'web-production' },
      authentication: 'USER',
      checks: 'PERMITTED',
    });
    return true;
  }
}

@Controller('widgets')
@UseGuards(FakeAuthGuard)
class WidgetsController {
  @Get()
  list() {
    // Another instance commits a revocation while this one is mid-request.
    if (state.advanceDuringHandler) state.generation += 1n;
    return { rows: ['secret-row'] };
  }

  @Post(':id')
  make() {
    state.mutations += 1;
    if (state.advanceDuringHandler) state.generation += 1n;
    return { ok: true };
  }

  @Get('raw')
  raw(@Res() res: { json: (b: unknown) => void }) {
    res.json({ rows: ['secret-row'] });
  }

  @Get('file')
  file() {
    return new StreamableFile(
      Readable.from([Buffer.from('secret-row'), Buffer.alloc(64, 'x')]),
    );
  }

  @Get('fail')
  fail() {
    if (state.advanceDuringHandler) state.generation += 1n;
    throw new Error('secret-row in an error');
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
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const POLICY_DIGEST = sha256Digest(policyBytes);
const ARTIFACT = sha256Digest('running-artifact-manifest');
const EXTRA_OPS = [
  'backend:GET /api/v1/widgets/raw',
  'backend:GET /api/v1/widgets/file',
  'backend:GET /api/v1/widgets/fail',
];
const CATALOGUE = new Set<string>([...TEST_CATALOGUE_IDS, ...EXTRA_OPS]);
const installedBoot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: { digest: TEST_CATALOGUE_DIGEST, ids: CATALOGUE },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
  execution: {
    definitions: new Map<Function, ExecutionBoundaryDefinition>(
      (
        [
          [WidgetsController.prototype.list, 'backend:GET /api/v1/widgets'],
          [
            WidgetsController.prototype.make,
            'backend:POST /api/v1/widgets/:id',
          ],
          [WidgetsController.prototype.raw, EXTRA_OPS[0]],
          [WidgetsController.prototype.file, EXTRA_OPS[1]],
          [WidgetsController.prototype.fail, EXTRA_OPS[2]],
        ] satisfies [Function, string][]
      ).map(([handler, operation_id]) => [
        handler,
        {
          operation_id,
          kind: 'HTTP',
          scope_kind: 'TENANT',
          authentication: 'USER',
          dependencies: [],
          resolve: async (input: object) => authenticated.get(input) ?? null,
        },
      ]),
    ),
  },
};
/**
 * A stored row exactly as ReleaseAuthorityStore returns it: real signed bytes
 * admitted under the installed policy for the running artifact. Authority is
 * read from the verified bytes (review F3), so operation overrides go there.
 */
function enabled(
  over: Partial<SelectableManifest> = {},
  body: Partial<ProfileManifestBody> = {},
  signer = owner,
): SelectableManifest {
  const b = testProfileBody(over.artifact_manifest_digest ?? ARTIFACT, {
    cohort: TEST_SELECTION_COHORT,
    enabled_operations: ['backend:GET /api/v1/widgets'],
    dependencies: {},
    scope: { kind: 'TENANT', tenant_id: TENANT },
    credential_channels: Object.fromEntries(
      [...CATALOGUE].map((op) => [op, ['BEARER']]),
    ),
    stream_bounds: Object.fromEntries(
      [...CATALOGUE].map((op) => [op, { max_bytes: 4096, chunk_bytes: 1024 }]),
    ),
    ...body,
  });
  return {
    manifest_digest: manifestDigest(b),
    target_key: TARGET_KEY,
    state: 'STAGED',
    cohort: b.cohort,
    effective_from: new Date(b.effective_from),
    effective_to: new Date(b.effective_to),
    enabled_operations: b.enabled_operations,
    sequence: b.sequence,
    policy_digest: POLICY_DIGEST,
    artifact_manifest_digest: ARTIFACT,
    manifest_bytes: signEnvelope(b, [signer]),
    ...over,
  };
}
const staged = (cohort_id: string, ops: string[]) =>
  enabled(
    { state: 'STAGED', cohort: { cohort_id, revision: 1 } },
    {
      profile_manifest_id: `staged-${cohort_id}`,
      sequence: 2,
      cohort: { cohort_id, revision: 1 },
      enabled_operations: ops,
    },
  );

async function appWith(
  boot: ReleaseAuthorityBootSource,
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [WidgetsController, UncataloguedController],
    providers: [
      { provide: ReleaseAuthorityStore, useValue: fakeStore },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
      ReleaseAuthorityGate,
      { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      { provide: APP_INTERCEPTOR, useClass: ReleaseAuthorityFenceInterceptor },
      FakeAuthGuard,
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
    Object.assign(state, {
      generation: 0n,
      manifests: [enabled()],
      failReads: false,
      reads: 0,
      advanceDuringHandler: false,
      assignments: [selectionAssignment({ kind: 'TENANT', tenant_id: TENANT })],
      mutations: 0,
    });
  });

  const expectDenied = (res: request.Response) => {
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('secret-row');
  };

  it('production with no installed boot policy denies even when an ENABLED manifest exists', async () => {
    expectDenied(
      await request(uninstalled.getHttpServer()).get('/api/v1/widgets'),
    );
    expect(state.reads).toBe(0);
  });

  it('production with no admitted ENABLED manifest denies', async () => {
    state.manifests = [];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
    state.manifests = [enabled({ state: 'SUSPENDED' })];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('admits exactly the operation the selected STAGED cohort manifest enables', async () => {
    const res = await request(installed.getHttpServer()).get('/api/v1/widgets');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ rows: ['secret-row'] });
  });

  it('a catalogued operation the manifest does not enable is denied', async () => {
    expectDenied(
      await request(installed.getHttpServer()).post('/api/v1/widgets/1'),
    );
  });

  it('a route absent from the deployed catalogue is denied even when a signed manifest enables it', async () => {
    state.manifests = [
      enabled(
        {},
        { enabled_operations: ['backend:GET /api/v1/gadgets/uncatalogued'] },
      ),
    ];
    expectDenied(
      await request(installed.getHttpServer()).get(
        '/api/v1/gadgets/uncatalogued',
      ),
    );
  });

  it('RA-REV-F8-baseline non-members cannot serve a TENANT read through a cohort-free ENABLED baseline', async () => {
    state.assignments = [];
    state.manifests = [
      enabled({ state: 'ENABLED', cohort: null }, { cohort: null }),
      staged('pilot', ['backend:POST /api/v1/widgets/:id']),
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
    expectDenied(
      await request(installed.getHttpServer())
        .get('/api/v1/widgets')
        .set('x-test-tenant', TENANT),
    );
    expectDenied(
      await request(installed.getHttpServer())
        .post('/api/v1/widgets/1')
        .set('x-test-tenant', TENANT),
    );
  });

  it('RA-REV-F8-cohort an authenticated actor assigned to the cohort is served the staged manifest only', async () => {
    state.manifests = [
      enabled(),
      staged('pilot', ['backend:POST /api/v1/widgets/:id']),
    ];
    state.assignments = [
      {
        tenant_id: TENANT,
        school_id: null,
        cohort_id: 'pilot',
        revision: 1,
        generation: 1,
        effective_from: new Date('2026-01-01Z'),
        effective_to: new Date('2099-01-01Z'),
      },
    ];
    expect(
      (
        await request(installed.getHttpServer())
          .post('/api/v1/widgets/1')
          .set('x-test-tenant', TENANT)
      ).status,
    ).toBe(201);
    expectDenied(
      await request(installed.getHttpServer())
        .get('/api/v1/widgets')
        .set('x-test-tenant', TENANT),
    );
    // The forged header path cannot reach the staged profile without authentication.
    expectDenied(
      await request(installed.getHttpServer())
        .post('/api/v1/widgets/1')
        .set('x-cohort-id', 'pilot')
        .set('x-test-unauthenticated', 'true'),
    );
  });

  it('RA-REV-F8-ambiguous two current assignments for the actor deny', async () => {
    state.manifests = [
      enabled(),
      staged('pilot', ['backend:GET /api/v1/widgets']),
    ];
    const row = {
      tenant_id: TENANT,
      school_id: null,
      revision: 1,
      generation: 1,
      effective_from: new Date('2026-01-01Z'),
      effective_to: new Date('2099-01-01Z'),
    };
    state.assignments = [
      { ...row, cohort_id: 'pilot' },
      { ...row, cohort_id: 'other' },
    ];
    expectDenied(
      await request(installed.getHttpServer())
        .get('/api/v1/widgets')
        .set('x-test-tenant', TENANT),
    );
  });

  it('RA-REV-F3-policy a row admitted under another boot policy digest stops serving', async () => {
    state.manifests = [
      enabled({ policy_digest: sha256Digest('rotated-away-policy') }),
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('RA-REV-F3-artifact-column a row whose stored artifact binding is another artifact stops serving', async () => {
    const row = enabled();
    state.manifests = [
      { ...row, artifact_manifest_digest: sha256Digest('other-artifact') },
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('RA-REV-F3-artifact-signed a row whose signed body binds another artifact stops serving', async () => {
    state.manifests = [
      enabled({}, { artifact_manifest_digest: sha256Digest('other-artifact') }),
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('RA-REV-F3-signature a row signed by a key the current policy does not trust stops serving', async () => {
    state.manifests = [enabled({}, {}, testSigner('rotated-out-key'))];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('RA-REV-F3-tamper a database column widened without re-signing cannot enable an operation', async () => {
    state.manifests = [
      enabled({
        enabled_operations: [
          'backend:GET /api/v1/widgets',
          'backend:POST /api/v1/widgets/:id',
        ],
      }),
    ];
    expectDenied(
      await request(installed.getHttpServer()).post('/api/v1/widgets/1'),
    );
    state.manifests = [
      { ...enabled(), manifest_digest: sha256Digest('forged-digest') },
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('RA-REV-F7-raw a @Res() handler is denied even with a byte bound because it bypasses the fence', async () => {
    state.manifests = [
      enabled({}, { enabled_operations: ['backend:GET /api/v1/widgets/raw'] }),
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets/raw'),
    );
    state.manifests = [
      enabled(
        {},
        {
          enabled_operations: ['backend:GET /api/v1/widgets/raw'],
          stream_bounds: {
            'backend:GET /api/v1/widgets/raw': {
              max_bytes: 4096,
              chunk_bytes: 1024,
            },
          },
        },
      ),
    ];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets/raw'),
    );
  });

  it('RA-REV-F7-stream a StreamableFile is denied without a measured interval even with byte bounds', async () => {
    const op = 'backend:GET /api/v1/widgets/file';
    state.manifests = [enabled({}, { enabled_operations: [op] })];
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets/file'),
    );
    state.manifests = [
      enabled(
        {},
        {
          enabled_operations: [op],
          stream_bounds: { [op]: { max_bytes: 4096, chunk_bytes: 1024 } },
        },
      ),
    ];
    const ok = await request(installed.getHttpServer())
      .get('/api/v1/widgets/file')
      .buffer(true)
      .parse((res, cb) => {
        const parts: Buffer[] = [];
        res.on('data', (c: Buffer) => parts.push(c));
        res.on('end', () => cb(null, Buffer.concat(parts)));
      });
    expect(ok.status).toBe(503);
    expect((ok.body as Buffer).toString()).not.toContain('secret-row');
    state.manifests = [
      enabled(
        {},
        {
          enabled_operations: [op],
          stream_bounds: { [op]: { max_bytes: 16, chunk_bytes: 8 } },
        },
      ),
    ];
    const capped = await request(installed.getHttpServer())
      .get('/api/v1/widgets/file')
      .buffer(true)
      .parse((res, cb) => {
        const parts: Buffer[] = [];
        // A typed refusal is not a protected byte response; count only the
        // protected payload against the unchanged sixteen-byte ceiling.
        res.on('data', (c: Buffer) => {
          if (res.statusCode !== 503) parts.push(c);
        });
        res.on('end', () => cb(null, Buffer.concat(parts)));
        res.on('error', () => cb(null, Buffer.concat(parts)));
      })
      .catch((e: { response?: { body?: Buffer } }) => ({
        status: 0,
        body: e.response?.body ?? Buffer.alloc(0),
      }));
    expect(
      ((capped.body as Buffer) ?? Buffer.alloc(0)).length,
    ).toBeLessThanOrEqual(16);
    expect(capped.status).toBe(503);
  });

  it('RA-REV-F7-effect a committed mutation is not discarded with 503 when the fence advances afterwards', async () => {
    state.manifests = [
      enabled({}, { enabled_operations: ['backend:POST /api/v1/widgets/:id'] }),
    ];
    state.advanceDuringHandler = true;
    const res = await request(installed.getHttpServer()).post(
      '/api/v1/widgets/1',
    );
    expect(res.status).toBe(201);
    expect(state.mutations).toBe(1);
  });

  it('RA-REV-F7-error a thrown error is rechecked: an advanced fence replaces the error body', async () => {
    state.manifests = [
      enabled({}, { enabled_operations: ['backend:GET /api/v1/widgets/fail'] }),
    ];
    expect(
      (await request(installed.getHttpServer()).get('/api/v1/widgets/fail'))
        .status,
    ).toBe(500);
    state.advanceDuringHandler = true;
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets/fail'),
    );
  });

  it('RA-P2-mask a reached dependency the profile does not enable records NOT_ENABLED once', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const execution = installedBoot.execution;
    if (!execution) throw new Error('the installed boot has no registry');
    const definitions = new Map(execution.definitions);
    const list = definitions.get(WidgetsController.prototype.list);
    if (!list) throw new Error('the registry has no list handler');
    // Stage one admits GET /widgets (the profile enables it); only stage two
    // sees that the handler also reaches POST /widgets/:id, which it does not.
    definitions.set(WidgetsController.prototype.list, {
      ...list,
      dependencies: ['backend:POST /api/v1/widgets/:id'],
    });
    const app = await appWith({
      ...installedBoot,
      execution: { ...execution, definitions },
    });
    try {
      state.manifests = [enabled()];
      expectDenied(await request(app.getHttpServer()).get('/api/v1/widgets'));
      expect(
        warn.mock.calls
          .map(([line]) => String(line))
          .filter((line) => line.startsWith('release_authority_denied_total')),
      ).toEqual(['release_authority_denied_total{reason=NOT_ENABLED}']);
    } finally {
      await app.close();
      warn.mockRestore();
    }
  });

  it('RA-P2-mask a stage-two identity refusal records its own reason once, never COHORT_UNRESOLVED', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const denials = () =>
      warn.mock.calls
        .map(([line]) => String(line))
        .filter((line) => line.startsWith('release_authority_denied_total'));
    try {
      state.manifests = [enabled()];
      // Stage one admits the catalogued operation; stage two cannot resolve the
      // handler's execution identity because no authenticator stamped a principal.
      expectDenied(
        await request(installed.getHttpServer())
          .get('/api/v1/widgets')
          .set('x-test-unauthenticated', 'true'),
      );
      expect(denials()).toEqual([
        'release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}',
      ]);
      // The same refusal when no execution adapter is installed at all.
      const noRegistry = await appWith({
        ...installedBoot,
        execution: undefined,
      });
      expectDenied(
        await request(noRegistry.getHttpServer()).get('/api/v1/widgets'),
      );
      await noRegistry.close();
      expect(denials()).toEqual([
        'release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}',
        'release_authority_denied_total{reason=EXECUTION_IDENTITY_UNRESOLVED}',
      ]);
    } finally {
      warn.mockRestore();
    }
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
    expect(
      (await request(installed.getHttpServer()).get('/api/v1/widgets')).status,
    ).toBe(200);
    state.manifests = [];
    state.generation = 1n;
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
    expect(state.reads).toBe(3);
  });

  it('AC-007: a fence advanced between admission and first byte discards the response', async () => {
    state.advanceDuringHandler = true;
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('an unreadable authority store denies (fail closed)', async () => {
    state.failReads = true;
    expectDenied(
      await request(installed.getHttpServer()).get('/api/v1/widgets'),
    );
  });

  it('a corrupted TCB component or an anchor mismatch denies', async () => {
    const corrupted = await appWith({
      ...installedBoot,
      observation: testObservation({
        tcb_digests: {
          ...testObservation().tcb_digests,
          MANIFEST_VERIFIER: sha256Digest('x'),
        },
      }),
    });
    expectDenied(
      await request(corrupted.getHttpServer()).get('/api/v1/widgets'),
    );
    await corrupted.close();
    const swapped = await appWith({
      ...installedBoot,
      anchor_digest: sha256Digest('other'),
    });
    expectDenied(await request(swapped.getHttpServer()).get('/api/v1/widgets'));
    await swapped.close();
  });

  it('development/test runtimes are unaffected by the gate', async () => {
    process.env.NODE_ENV = 'test';
    state.manifests = [];
    expect(
      (await request(uninstalled.getHttpServer()).post('/api/v1/widgets/1'))
        .status,
    ).toBe(201);
  });

  it('a non-HTTP transport is denied by the gate', async () => {
    const gate = installed.get(ReleaseAuthorityGate);
    const rpc = { getType: () => 'rpc' } as unknown as ExecutionContext;
    await expect(gate.admitRestricted(rpc)).rejects.toMatchObject({
      status: 503,
    });
  });
});
