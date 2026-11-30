/**
 * ADR-007 section 7 (signed): "This ADR admits exactly three operations as
 * `PRE_PRINCIPAL` ... No other operation is `PRE_PRINCIPAL` until an amendment
 * of this ADR names its id" and "Recovery request and complete, setup complete,
 * invitation preview and accept, and version check stay named in the class
 * above, but this ADR admits no id for any of them".
 *
 * By behaviour, over HTTP, through the real ReleaseAdmissionGuard,
 * ReleaseAuthorityGate, the real execution registry built from the real typed
 * catalogue, and a signed TEST baseline that enables exactly the three: an
 * anonymous request (no cookie, no Bearer) to sign-in, refresh and logout
 * reaches its handler; the same request to version check, contact, the OAuth
 * callback and the status read is refused with the registered 503 before any
 * handler runs. Stub controllers carry the real routes; the handlers record
 * every call so a refused request is shown to have run nothing.
 */
import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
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
import { deploymentTargetKey } from './release-authority.types';
import { selectionBaseline } from './testing/receipted-selection.fixtures';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_PRE_PRINCIPAL_OPS,
  TEST_TARGET,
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
  @Get('status')
  status() {
    handled.push('status');
    return { ok: true };
  }
}
@Controller('app')
class VersionStub {
  @Get('version-check')
  check() {
    handled.push('version-check');
    return { ok: true };
  }
}
@Controller('contact')
class ContactStub {
  @Post()
  submit() {
    handled.push('contact');
    return { ok: true };
  }
}
@Controller('auth/oauth')
class OAuthStub {
  @Post('callback')
  callback() {
    handled.push('oauth-callback');
    return { ok: true };
  }
}

const owner = testSigner('closed-list-owner-1');
const policyBytes = JSON.stringify(
  testPolicy([
    {
      signer: owner,
      roles: ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER'],
    },
  ]),
);
const POLICY_DIGEST = sha256Digest(policyBytes);
const ARTIFACT = sha256Digest('closed-list-artifact');
const TARGET_KEY = deploymentTargetKey(TEST_TARGET);
const REFUSED = [
  ['version check', 'get', '/api/v1/app/version-check', 'version-check'],
  ['contact', 'post', '/api/v1/contact', 'contact'],
  [
    'the OAuth callback',
    'post',
    '/api/v1/auth/oauth/callback',
    'oauth-callback',
  ],
  ['the status read', 'get', '/api/v1/auth/web-session/status', 'status'],
] as const;
const ADMITTED = [
  ['sign-in', '/api/v1/auth/web-session/login', 'login'],
  ['refresh', '/api/v1/auth/web-session/refresh', 'refresh'],
  ['logout', '/api/v1/auth/web-session/logout', 'logout'],
] as const;

const controllers = discoverReleaseControllers([
  WebSessionStub,
  VersionStub,
  ContactStub,
  OAuthStub,
]);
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
const store = {
  snapshot: async (target_key: string) => ({
    target_key,
    generation: 0n,
    manifests: [
      selectionBaseline(ARTIFACT, POLICY_DIGEST, owner, {
        stream_bounds: Object.fromEntries(
          TEST_PRE_PRINCIPAL_OPS.map((op) => [
            op,
            { max_bytes: 4096, chunk_bytes: 1024 },
          ]),
        ),
      }),
    ],
    now: new Date('2026-06-02T00:00:00Z'),
  }),
  generation: async () => 0n,
  cohortAssignments: async () => [],
};

describe('ADR-007 section 7: the closed list of three, by behaviour through the real gate', () => {
  const original = { ...process.env };
  let app: INestApplication;

  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    const moduleRef = await Test.createTestingModule({
      controllers: [WebSessionStub, VersionStub, ContactStub, OAuthStub],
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
  });

  it.each(ADMITTED)(
    'an anonymous request to %s is admitted (the baseline lists it)',
    async (_name, path, mark) => {
      const res = await request(app.getHttpServer()).post(path);
      expect(res.status).toBeLessThan(300);
      expect(handled).toEqual([mark]);
    },
  );

  it.each(REFUSED)(
    'an anonymous request to %s is refused with the registered 503 and no handler runs',
    async (_name, method, path) => {
      const res = await request(app.getHttpServer())[method](path);
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(handled).toEqual([]);
    },
  );
});
