/**
 * ADR-007 section 6: the three pre-principal operations are "served by the
 * cohort-free ENABLED PUBLICATION baseline ... and by no other manifest".
 * Review F1: the pre-authentication ingress counted any trusted ENABLED or
 * STAGED in-window manifest listing the operation, so a STAGED cohort
 * manifest (which must list all three) opened stage one for them when the
 * baseline was gone, and the caller then saw the handler stage (401/403)
 * where an unadmitted deployment answers the registered 503: a state oracle
 * (RELEASE-AUTH-AC-006, INV-AUTHZ-043).
 *
 * Real ReleaseAdmissionGuard and ReleaseAuthorityGate over HTTP; the stub
 * handlers record every call.
 */
import {
  Controller,
  Logger,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { sha256Digest } from './release-authority-canonical.helper';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  deploymentTargetKey,
  type ProfileManifestBody,
  type SelectableManifest,
} from './release-authority.types';
import {
  selectionBaseline,
  selectionProfileBody,
  selectionRow,
  TEST_SELECTION_COHORT,
} from './testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
  testBaselineBody,
  testObservation,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';

const handled: string[] = [];

@Controller('auth/web-session')
class WebSessionStub {
  @Post('login')
  login() {
    handled.push('login');
    return { ok: true };
  }
  @Post('refresh')
  refresh() {
    handled.push('refresh');
    return { ok: true };
  }
  @Post('logout')
  logout() {
    handled.push('logout');
    return { ok: true };
  }
}

const owner = testSigner('ingress-baseline-owner-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const POLICY_DIGEST = sha256Digest(policyBytes);
const ARTIFACT = sha256Digest('ingress-baseline-artifact');
const TARGET_KEY = deploymentTargetKey(TEST_TARGET);
const NOW = new Date('2026-06-02T00:00:00Z');
const ROUTES = [
  ['sign-in', '/api/v1/auth/web-session/login'],
  ['refresh', '/api/v1/auth/web-session/refresh'],
  ['logout', '/api/v1/auth/web-session/logout'],
] as const;

const controllers = discoverReleaseControllers([WebSessionStub]);
const executionIds = RELEASE_CATALOGUE_ENTRIES.map(
  (entry) => `backend:${entry.binding}`,
);
const boot: ReleaseAuthorityBootSource = {
  policy_bytes: policyBytes,
  anchor_digest: sha256Digest(policyBytes),
  observation: testObservation(),
  catalogue: {
    digest: TEST_CATALOGUE_DIGEST,
    ids: new Set<string>([...executionIds, ...TEST_PRE_PRINCIPAL_OPS]),
  },
  target: TEST_TARGET,
  artifact_manifest_digest: ARTIFACT,
  execution: buildExecutionRegistry(
    RELEASE_CATALOGUE_ENTRIES,
    controllers,
    TARGET_KEY,
  ),
};

const bounds = Object.fromEntries(
  TEST_PRE_PRINCIPAL_OPS.map((op) => [
    op,
    { max_bytes: 4096, chunk_bytes: 1024 },
  ]),
);
const baselineWith = (
  state: SelectableManifest['state'],
  over: Partial<ProfileManifestBody> = {},
): SelectableManifest => {
  if (state === 'ENABLED' && Object.keys(over).length === 0)
    return selectionBaseline(ARTIFACT, POLICY_DIGEST, owner, {
      stream_bounds: bounds,
    });
  return selectionRow(
    testBaselineBody(ARTIFACT, { stream_bounds: bounds, ...over }),
    state,
    POLICY_DIGEST,
    owner,
  );
};
const cohortManifest = (state: 'STAGED' | 'ENABLED'): SelectableManifest =>
  selectionRow(
    selectionProfileBody(ARTIFACT, {
      profile_manifest_id: 'cohort-listing-the-three',
      sequence: 2,
      cohort: TEST_SELECTION_COHORT,
      scope: {
        kind: 'TENANT',
        tenant_id: '10000000-0000-4000-8000-00000000000a',
      },
      stream_bounds: bounds,
    }),
    state,
    POLICY_DIGEST,
    owner,
  );

const rows: { manifests: SelectableManifest[] } = { manifests: [] };
const store = {
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 0n,
    manifests: rows.manifests,
    now: NOW,
  }),
  generation: async () => 0n,
  cohortAssignments: async () => [],
};

interface Seen {
  status: number;
  body: unknown;
  headers: Record<string, string>;
  reasons: string[];
}

describe('ADR-007 section 6: ingress serves the three by the ENABLED cohort-free PUBLICATION baseline only (review F1)', () => {
  const original = { ...process.env };
  let app: INestApplication;
  let warn: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WebSessionStub],
      providers: [
        { provide: ReleaseAuthorityStore, useValue: store },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        ReleaseAuthorityGate,
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        {
          provide: APP_INTERCEPTOR,
          useClass: ReleaseAuthorityFenceInterceptor,
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  });
  afterAll(async () => {
    process.env = original;
    await app.close();
  });
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    handled.length = 0;
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => warn.mockRestore());

  async function seen(path: string, manifests: SelectableManifest[]) {
    rows.manifests = manifests;
    warn.mockClear();
    const res = await request(app.getHttpServer()).post(path);
    const headers: Record<string, string> = { ...res.headers };
    delete headers.date;
    delete headers.etag;
    const out: Seen = {
      status: res.status,
      body: res.body,
      headers,
      reasons: warn.mock.calls
        .map(([line]) => String(line))
        .filter((line) => line.startsWith('release_authority_denied_total')),
    };
    return out;
  }

  const NOT_ENABLED = ['release_authority_denied_total{reason=NOT_ENABLED}'];
  const pastWindow = baselineWith('ENABLED', {
    effective_from: '2026-01-01T00:00:00.000Z',
    effective_to: '2026-03-01T00:00:00.000Z',
  });
  const SCENARIOS: [string, () => SelectableManifest[]][] = [
    ['no baseline, one STAGED cohort (S1)', () => [cohortManifest('STAGED')]],
    ['no baseline, one ENABLED cohort', () => [cohortManifest('ENABLED')]],
    [
      'baseline SUSPENDED, cohort STAGED',
      () => [baselineWith('SUSPENDED'), cohortManifest('STAGED')],
    ],
    [
      'baseline REVOKED (key revoked), cohort STAGED',
      () => [baselineWith('REVOKED'), cohortManifest('STAGED')],
    ],
    [
      'baseline past its window, cohort STAGED',
      () => [pastWindow, cohortManifest('STAGED')],
    ],
  ];

  describe.each(ROUTES)('%s', (_name, path) => {
    it.each(SCENARIOS)(
      '%s: the registered 503 at ingress, reason NOT_ENABLED, no handler',
      async (_scenario, build) => {
        const res = await seen(path, build());
        expect(res.status).toBe(503);
        expect(res.reasons).toEqual(NOT_ENABLED);
        expect(handled).toEqual([]);
      },
    );

    it.each(SCENARIOS)(
      '%s: byte-identical to nothing staged (status, body, headers, log)',
      async (_scenario, build) => {
        const nothing = await seen(path, []);
        expect(nothing.status).toBe(503);
        expect(nothing.reasons).toEqual(NOT_ENABLED);
        expect(await seen(path, build())).toEqual(nothing);
      },
    );

    it('the ENABLED in-window cohort-free PUBLICATION baseline still admits', async () => {
      const res = await seen(path, [baselineWith('ENABLED')]);
      expect(res.status).toBeLessThan(300);
      expect(handled).toHaveLength(1);
    });

    it('an ENABLED baseline plus a STAGED cohort still admits (the baseline serves)', async () => {
      const res = await seen(path, [
        baselineWith('ENABLED'),
        cohortManifest('STAGED'),
      ]);
      expect(res.status).toBeLessThan(300);
      expect(handled).toHaveLength(1);
    });
  });

  /**
   * Review F7 (low, design; signed behaviour, no code change): logout is one of
   * the three, so while the baseline is not ENABLED stage one refuses it with
   * the registered 503 BEFORE the handler: the server session is not revoked
   * and no cookie is cleared. A person on a shared device cannot log out
   * during a suspension. The second amendment proposes "logout always served".
   */
  describe('F7: logout is not served while the baseline is not ENABLED (signed behaviour, pinned)', () => {
    const LOGOUT = '/api/v1/auth/web-session/logout';
    it.each<[string, () => SelectableManifest[]]>([
      ['SUSPENDED', () => [baselineWith('SUSPENDED')]],
      ['DISABLED', () => [baselineWith('DISABLED')]],
      ['STAGED', () => [baselineWith('STAGED')]],
      ['REVOKED', () => [baselineWith('REVOKED')]],
      ['past its window', () => [pastWindow]],
    ])(
      'baseline %s: the registered 503, the handler never runs, no Set-Cookie',
      async (_name, build) => {
        const res = await seen(LOGOUT, build());
        expect(res.status).toBe(503);
        expect(res.headers['set-cookie']).toBeUndefined();
        expect(res.reasons).toEqual(NOT_ENABLED);
        expect(handled).toEqual([]);
      },
    );

    it('baseline ENABLED: logout reaches its handler', async () => {
      const res = await seen(LOGOUT, [baselineWith('ENABLED')]);
      expect(res.status).toBeLessThan(300);
      expect(handled).toEqual(['logout']);
    });
  });
});
