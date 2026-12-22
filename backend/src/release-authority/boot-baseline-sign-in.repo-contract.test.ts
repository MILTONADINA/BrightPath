/** INV-AUTHZ-130 / Amendment 4 §8: HTTP through shipped release guards and BFF.
 * Real loader, signatures, release SQL triggers, BFF SQL custody, controller,
 * intake and credential-channel guards. Explicit doubles: password provider,
 * token validator, login budget and feature-55 abuse budget. Not hosted proof.
 */
import type { INestApplication } from '@nestjs/common';
import { resolve } from 'node:path';
import { configureApp } from '../app-setup';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.runtime';
import {
  AmbiguousCredentialGuard,
  BffIntakeGate,
} from '../auth/bff-intake.gate';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { CredentialChannelGuard } from '../common/guards/credential-channel.guard';

import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { PrismaService } from '../prisma/prisma.service';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import {
  generatePractice,
  type GeneratedPractice,
} from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';
import {
  BROWSER,
  EMAIL,
  PASSWORD,
  OPERATOR,
  provisionOperatorFixture,
  signInRuntime,
} from './testing/boot-sign-in.fixtures';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

jest.setTimeout(120_000);
const saved = { ...process.env };
let db: ReleaseAuthorityDb;
let app: INestApplication | undefined;
let p: GeneratedPractice;
let session: ReturnType<typeof signInRuntime>;
beforeEach(async () => {
  p = generatePractice('practice-section8-http', 'practice-local', true);
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  for (const name of [
    'VERCEL',
    'VERCEL_ENV',
    'RELEASE_BOOT_POLICY_FILE',
    'RELEASE_BOOT_POLICY_SHA256',
    'RELEASE_PROFILE_MANIFEST_FILE',
    'RELEASE_ENVIRONMENT_ID',
  ])
    delete process.env[name];
  Object.assign(process.env, p.env);
  session = signInRuntime(db.prisma);
});
afterEach(async () => {
  await app?.close();
  app = undefined;
  await db.stop();
  jest.restoreAllMocks();
  process.env = { ...saved };
});

async function install(env: Record<string, string> = p.env) {
  const probe = await createProductionBootProbe(env, db.prisma, {
    artifactRoot: p.artifact_root,
  });
  return installProductionBoot(
    env,
    probe,
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
}
async function mount(boot: ReleaseAuthorityBootSource) {
  const module = await Test.createTestingModule({
    controllers: [BffWebSessionController],
    providers: [
      { provide: PrismaService, useValue: db.prisma },
      { provide: BFF_WEB_SESSION_RUNTIME, useValue: session.runtime },
      {
        provide: AbuseBudgetService,
        useValue: {
          reserve: async () => ({
            allowed: true,
            suppressAmplification: false,
            configVersion: 'section8-http-fixture',
          }),
        },
      },
    ],
  })
    .overrideGuard(PasswordLoginBudgetGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication({ logger: false });
  configureApp(app, { skipCors: true });
  const reflector = new Reflector();
  const gate = new ReleaseAuthorityGate(
    new ReleaseAuthorityStore(db.prisma),
    boot,
  );
  const denial = jest.spyOn(gate, 'deny');
  const operation = new ReleaseOperationGuard(
    reflector,
    new ReleaseDisableStateService(db.prisma),
    new ReleaseCatalogueGateService(
      RELEASE_CATALOGUE_ENTRIES,
      new ReleaseCatalogueAdmissionService(db.prisma, p.catalogue_digest),
    ),
  );
  const operationSpy = jest.spyOn(operation, 'canActivate');
  app.useGlobalGuards(
    new ReleaseAdmissionGuard(reflector, undefined, undefined, gate),
    operation,
    new AmbiguousCredentialGuard(),
    new BffIntakeGate(reflector, session.runtime),
    new CredentialChannelGuard(reflector),
  );
  await app.init();
  return { denial, operationSpy, server: app.getHttpServer() };
}

it('section8-http boots measured-empty practice SQL through tenantless operator sign-in', async () => {
  expect(
    await db.prisma.$queryRaw`SELECT count(*)::int AS n FROM auth.users`,
  ).toEqual([{ n: 0 }]);
  expect(await db.prisma.profiles.count()).toBe(0);
  const installed = await install();
  expect(installed.findings).toEqual([]);
  await provisionOperatorFixture(db.prisma);
  const { server, denial, operationSpy } = await mount(installed.source);
  const res = await request(server)
    .post('/api/v1/auth/web-session/login')
    .set(BROWSER)
    .send({ email: EMAIL, password: PASSWORD });
  expect(res.status).toBe(200);
  expect(denial).not.toHaveBeenCalled();
  expect(operationSpy).toHaveBeenCalledTimes(1);
  expect(session.provider.password).toHaveBeenCalledWith(EMAIL, PASSWORD);
  expect(res.body).toEqual({
    subjectReference: session.runtime.subjectReference.of(OPERATOR),
    csrfToken: expect.any(String),
  });
  const cookie = res.headers['set-cookie'][0];
  expect(cookie).toContain('Secure; HttpOnly; SameSite=Lax');
  const handle = cookie.split(';')[0].split('=')[1];
  const material = await session.store.load(handle);
  expect(material.binding).toMatchObject({
    userId: OPERATOR,
    tenantId: null,
    scope: 'identity',
  });
  expect(res.body.csrfToken).toBe(session.runtime.policy.csrfToken(handle));
  expect(await db.prisma.bff_sessions.count()).toBe(1);
  process.stdout.write(
    'SECTION8_HTTP practice_empty_boot=true operator_fixture_sign_in=200 durable_bff_sessions=1 provider=double\n',
  );
});

it('section8-http missing boot receipt refuses sign-in before provider or session writes', async () => {
  const env = { ...p.env };
  delete env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE;
  delete env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST;
  const installed = await install(env);
  expect(installed.findings).toEqual(['BOOT_RECEIPT_MISSING']);
  const { server, denial, operationSpy } = await mount(installed.source);
  const res = await request(server)
    .post('/api/v1/auth/web-session/login')
    .set(BROWSER)
    .send({ email: EMAIL, password: PASSWORD });
  expect(res.status).toBe(503);
  expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  expect(denial).toHaveBeenCalledWith('NOT_ENABLED');
  expect(operationSpy).not.toHaveBeenCalled();
  expect(session.provider.password).not.toHaveBeenCalled();
  expect(await db.prisma.bff_sessions.count()).toBe(0);
  expect(await db.prisma.release_authority_boot_installations.count()).toBe(0);
  expect(res.headers['set-cookie']).toBeUndefined();
  // Same-shape sweep: refresh/logout must use the same bootstrap refusal,
  // before intake can demand a cookie or CSRF value.
  for (const route of ['refresh', 'logout']) {
    denial.mockClear();
    const refused = await request(server)
      .post(`/api/v1/auth/web-session/${route}`)
      .set(BROWSER);
    expect(refused.status).toBe(503);
    expect(refused.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(denial).toHaveBeenCalledWith('NOT_ENABLED');
    expect(refused.headers['set-cookie']).toBeUndefined();
  }
  expect(session.provider.refresh).not.toHaveBeenCalled();
  expect(await db.prisma.bff_sessions.count()).toBe(0);
  process.stdout.write(
    'SECTION8_HTTP missing_boot_receipt sign_in=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED provider_calls=0\n',
  );
});

it('section8-http production without owner receipts refuses sign-in through the real release guard', async () => {
  const env = {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'section8-production-refusal',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'production',
  };
  process.env = { ...saved, ...env };
  delete process.env.BRIGHTPATH_RELEASE_PRACTICE_STACK;
  const installed = await install(env);
  expect(installed.findings).toEqual(['BOOT_POLICY_NOT_INSTALLED']);
  const { server, denial } = await mount(installed.source);
  const res = await request(server)
    .post('/api/v1/auth/web-session/login')
    .set(BROWSER)
    .send({ email: EMAIL, password: PASSWORD });
  expect(res.status).toBe(503);
  expect(res.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  expect(denial).toHaveBeenCalledWith('NOT_ENABLED');
  expect(session.provider.password).not.toHaveBeenCalled();
  expect(await db.prisma.bff_sessions.count()).toBe(0);
  expect(await db.prisma.release_authority_audit.count()).toBe(0);
  expect(res.headers['set-cookie']).toBeUndefined();
  process.stdout.write(
    'SECTION8_HTTP production_without_owner_receipts sign_in=503 code=RELEASE_AUTHORITY_UNAVAILABLE reason=NOT_ENABLED provider_calls=0\n',
  );
});
