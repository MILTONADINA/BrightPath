/**
 * ADR-007 prerequisite 8: in production mode on the practice stack, with the
 * practice policy the GENERATOR emitted and an owner-receipted ENABLED
 * baseline, BFF sign-in (login, refresh, logout) is admitted and every other
 * route is refused with the registered 503 before any handler runs.
 *
 * Real: the generator's builder (in-process, keys in memory), the production
 * boot (`bootReleaseAuthority`: probe, policy, root-signed receipt, practice
 * marker, execution registry, durable boot record), the admission and
 * transition stores, PostgreSQL (PGlite) with the repository's migrations, the
 * ReleaseAdmissionGuard and ReleaseAuthorityGate. No store is a test double.
 * Stub controllers carry the real routes so a refused request is shown to have
 * run nothing.
 */
import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { manifestDigest } from './manifest-admission.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { bootReleaseAuthority } from './release-authority-boot.provider';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ownerReceipt } from './testing/release-authority.fixtures';
import {
  generatePractice,
  type GeneratedPractice,
} from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';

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

const ADMITTED = [
  ['sign-in', '/api/v1/auth/web-session/login', 'login'],
  ['refresh', '/api/v1/auth/web-session/refresh', 'refresh'],
  ['logout', '/api/v1/auth/web-session/logout', 'logout'],
] as const;
const REFUSED = [
  ['the status read', 'get', '/api/v1/auth/web-session/status'],
  ['version check', 'get', '/api/v1/app/version-check'],
  ['contact', 'post', '/api/v1/contact'],
  ['the OAuth callback', 'post', '/api/v1/auth/oauth/callback'],
] as const;

describe('practice stack in production mode: sign-in admitted, everything else refused', () => {
  const original = { ...process.env };
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let practice: GeneratedPractice;
  let store: ReleaseAuthorityStore;
  let boot: ReleaseAuthorityBootSource;
  const enable = async () => {
    const admissions = new ReleaseAuthorityAdmissionStore(db.prisma);
    const ctx = {
      policy: practice.policy,
      policy_digest: practice.policy_digest,
      target: boot.target ?? practice.policy.deployment_targets[0],
      catalogue_digest: practice.catalogue_digest,
      catalogue_ids: boot.catalogue?.ids ?? new Set<string>(),
      observed_build: practice.observed_build,
      profile_contract: practice.baseline_contract,
      now: new Date(),
    };
    return { admissions, ctx };
  };

  beforeAll(async () => {
    practice = generatePractice();
    db = await startReleaseAuthorityDb();
    store = new ReleaseAuthorityStore(db.prisma);
    process.env.NODE_ENV = 'production';
    boot = await bootReleaseAuthority(
      db.prisma,
      new ReleaseAuthorityBootInstallationStore(db.prisma),
      practice.env,
      {},
      {
        entries: RELEASE_CATALOGUE_ENTRIES,
        controllers: () =>
          discoverReleaseControllers([
            WebSessionStub,
            VersionStub,
            ContactStub,
            OAuthStub,
          ]),
      },
    );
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
  }, 180_000);
  afterAll(async () => {
    process.env = original;
    await app.close();
    await db.stop();
  });
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    handled.length = 0;
  });

  it('the generated practice root installs under the production boot, marked practice', () => {
    expect(boot.policy_bytes).not.toBeNull();
    expect(boot.artifact_manifest_digest).toBe(practice.artifact_digest);
  });

  it('before any ENABLED baseline exists, sign-in is refused too (the 503)', async () => {
    const res = await request(app.getHttpServer()).post(ADMITTED[0][1]);
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(handled).toEqual([]);
  });

  it('the owner-receipted baseline reaches ENABLED through the real stores', async () => {
    const { admissions, ctx } = await enable();
    const actor = 'practice-operator';
    const intent = (n: string) => ({
      intent_id: `i-${n}`,
      request_id: `r-${n}`,
      actor_ref: actor,
    });
    const artifact = await admissions.admitArtifact(
      practice.artifact_bytes,
      { ...ctx, profile_contract: undefined },
      intent('artifact'),
    );
    expect(artifact).toMatchObject({ outcome: 'ADMITTED' });
    expect(
      await admissions.admitProfile(
        practice.baseline_bytes,
        ctx,
        intent('baseline'),
      ),
    ).toMatchObject({ outcome: 'ADMITTED' });
    const digest = manifestDigest(practice.baseline_body);
    let row = 1;
    for (const [from, to] of [
      ['DISABLED', 'STAGED'],
      ['STAGED', 'ENABLED'],
    ] as const) {
      const id = `i-${from}-${to}`;
      const out = await store.transition(
        {
          target_key: practice.target_key,
          manifest_digest: digest,
          from,
          to,
          expected_row_version: row,
          intent_id: id,
          request_id: `r-${id}`,
          actor_ref: actor,
          owner_receipt: ownerReceipt(
            practice.root,
            {
              target_key: practice.target_key,
              manifest_digest: digest,
              from,
              to,
              intent_id: id,
            },
            {
              issued_at: practice.baseline_body.effective_from,
              expires_at: practice.baseline_body.effective_to,
            },
          ),
        },
        practice.policy,
        practice.baseline_contract,
      );
      expect(out).toMatchObject({ outcome: 'COMMITTED', state: to });
      row += 1;
    }
  });

  it.each(ADMITTED)(
    'an anonymous request to %s is admitted (the ENABLED baseline lists it)',
    async (_name, path, mark) => {
      const res = await request(app.getHttpServer()).post(path);
      expect(res.status).toBeLessThan(300);
      expect(handled).toEqual([mark]);
    },
  );

  it.each(REFUSED)(
    'every other route (%s) is refused with the registered 503 and no handler runs',
    async (_name, method, path) => {
      const res = await request(app.getHttpServer())[method](path);
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(handled).toEqual([]);
    },
  );
});
