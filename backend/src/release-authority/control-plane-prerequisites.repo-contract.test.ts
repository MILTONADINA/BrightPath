/** Amendment 4 §§6–7: real production boot, SQL custody, guards and ceremony/control controllers.
 * Provider password/token/TOTP validation and login/abuse budgets are explicit doubles.
 * No success response, session elevation, grant decision or control store is substituted.
 */
import { type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { resolve } from 'node:path';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { BffWebSessionController } from '../auth/bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.runtime';
import { BffIntakeGate } from '../auth/bff-intake.gate';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  carrySnapshot,
  type RequestAuthorizationSnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { RolesGuard } from '../auth/roles.guard';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { AuditService } from '../audit/audit.service';
import { TenantPlatformLifecycleController } from '../domain-persistence/tenant-platform-lifecycle.controller';
import { TenantProvisioningService } from '../domain-persistence/tenant-provisioning.service';
import { TenantLifecycleService } from '../domain-persistence/tenant-lifecycle.service';
import { provisioningBinding } from '../domain-persistence/tenant-provisioning-elevation.helper';
import { DomainPersistenceProvisionTenantDto } from '../domain-persistence/dto/domain-persistence-provision.dto';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import { RecoveryCeremonyController } from '../auth/web-ceremonies/recovery-ceremony.controller';
import {
  createWebCeremoniesRuntime,
  WEB_CEREMONIES_RUNTIME,
} from '../auth/web-ceremonies/web-ceremonies.runtime';
import { DisabledWebCeremonyProvider } from '../auth/web-ceremonies/ceremony-provider.port';
import { BffMfaCustody } from '../auth/web-ceremonies/bff-mfa-custody.helper';
import { MfaCeremony } from '../auth/web-ceremonies/mfa-ceremony.helper';
import { mfaFactorNotPending } from '../auth/web-ceremonies/ceremony-errors.helper';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { CeremonyBudgetStore } from '../auth/web-ceremonies/ceremony-budget.store';
import { loadWebCeremonyLimits } from '../auth/web-ceremonies/ceremony-limits.config';
import type { CeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import type { Prisma } from '@prisma/client';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import { ControlPlanePrerequisiteAdmission } from './control-plane-prerequisite-admission.helper';
import { RELEASE_AUTHORITY_BOOT } from './release-authority-gate.helper';
import { runtimeControlAuthority } from './release-authority-control.providers';
import { ReleaseControlOperatorSessionSource } from './release-authority-operator-session.source';
import { bootControlContextSource } from './release-authority-control-context.helper';
import { bootReleaseAuthority } from './release-authority-boot.provider';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';
import {
  signInRuntime,
  provisionOperatorFixture,
  BROWSER,
  OPERATOR,
  EMAIL,
  PASSWORD,
} from './testing/boot-sign-in.fixtures';
import { admissionIdempotencyKey } from './release-authority-admission-write.helper';
import {
  sha256Digest,
  isPlainObject,
  ed25519PublicKey,
} from './release-authority-canonical.helper';
import { signEnvelope } from './testing/release-authority.fixtures';
import {
  beginPendingElevation,
  completePendingElevation,
  pendingElevation,
} from './control-plane-pending-elevation.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import {
  BOOT_INSTALLATION_RECEIPT_SCHEMA,
  verifyBootInstallationReceipt,
} from './boot-installation-receipt.helper';
import { prerequisiteBinding } from './control-plane-prerequisite-binding.helper';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import {
  CONTROL_PLANE_PREREQUISITE_ROUTES,
  CONTROL_PLANE_V2_ROUTES,
} from './boot-policy-v2.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import type { GeneratedPractice } from './testing/practice-generated-root.fixtures';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

const FACTOR = '20000000-0000-4000-8000-000000000003';
const OTHER = '20000000-0000-4000-8000-000000000004';
const OTHER_FACTOR = '20000000-0000-4000-8000-000000000005';
const saved = { ...process.env };
const controllers = [
  BffWebSessionController,
  ElevationCeremonyController,
  BffMfaChallengeController,
  WebSessionMfaCeremonyController,
  RecoveryCeremonyController,
  ReleaseAuthorityControlController,
  TenantPlatformLifecycleController,
];
jest.setTimeout(120_000);

const ceremonyEnv = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: BROWSER.Origin,
  BFF_SESSION_ACTIVE_KEY_ID: 'test1',
  BFF_SESSION_KEYS: 'test1',
  BFF_HANDLE_KEY_TEST1: Buffer.alloc(32, 19).toString('base64url'),
  BFF_ENCRYPTION_KEY_TEST1: Buffer.alloc(32, 27).toString('base64url'),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
  BFF_RECOVERY_LINK_SECONDS: '1800',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

function snapshot(
  tenantId: string | null,
  subjectId: string,
): RequestAuthorizationSnapshot {
  return {
    kind: 'request',
    subjectId,
    sessionId: null,
    tenantId,
    leafSchoolId: null,
    userActive: true,
    tenantActive: tenantId !== null,
    subscriptionActive: false,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: new Date().toISOString(),
    principalTenantId: tenantId,
    profile: {
      found: true,
      status: 'active',
      tenantId,
      organizationId: null,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: null,
    // INV-AUTHZ-173: the product bootstrap writes no user_roles row; the
    // operator's only authority is its PLATFORM access grant.
    roleRows: [],
    mfa: {
      requireMfa: true,
      factor: null,
      sessionProven: true,
      hasVerifiedFactor: true,
    },
    sessionRevoked: false,
  };
}

describe('Amendment 4 authenticated prerequisite HTTP', () => {
  let db: ReleaseAuthorityDb;
  let app: INestApplication;
  let session: ReturnType<typeof signInRuntime>;
  let headers: Record<string, string>;
  let body: Record<string, string>;
  let artifact: string;
  let tenantId: string | null = null;
  let principalId = OPERATOR;
  let mfaNow = Date.now();
  let denial: jest.SpyInstance;
  let prerequisites: ControlPlanePrerequisiteAdmission;
  let productionMfa: MfaCeremony;
  let boot: ReleaseAuthorityBootSource;
  let practice: GeneratedPractice;
  let bootV3: ReleaseAuthorityBootSource;
  let practiceV3: GeneratedPractice;

  beforeAll(async () => {
    process.env.MIGRATIONS_DIR = resolve(
      __dirname,
      '../../../supabase/migrations',
    );
    process.env.PGLITE_REPLAY_MODULE = resolve(
      __dirname,
      '../../../scripts/lib/pglite-whole-chain-replay.mjs',
    );
    practice = generatePractice(
      'practice-prerequisite-http',
      'practice-local',
      true,
    );
    db = await startReleaseAuthorityDb('boot-sign-in');
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    Object.assign(process.env, practice.env);
    boot = await bootReleaseAuthority(
      db.prisma,
      new ReleaseAuthorityBootInstallationStore(db.prisma),
      practice.env,
      { artifactRoot: practice.artifact_root },
      {
        entries: RELEASE_CATALOGUE_ENTRIES,
        controllers: () => discoverReleaseControllers(controllers),
      },
    );
    expect(boot.policy_bytes).not.toBeNull();
    expect(
      (
        await new ReleaseAuthorityStore(db.prisma).snapshot(practice.target_key)
      ).manifests.filter((m) => m.state === 'ENABLED')[0].enabled_operations,
    ).toHaveLength(3);
    // Install both real signed policies while the shared fixture is still
    // population-empty; a new baseline correctly refuses populated targets.
    practiceV3 = generatePractice(
      'practice-prerequisite-v3',
      'practice-local',
      'v3',
    );
    bootV3 = await bootReleaseAuthority(
      db.prisma,
      new ReleaseAuthorityBootInstallationStore(db.prisma),
      practiceV3.env,
      { artifactRoot: practiceV3.artifact_root },
    );
    expect(bootV3.policy_bytes).not.toBeNull();
    await provisionOperatorFixture(db.prisma);
    await db.prisma.public_users.create({
      data: {
        id: OPERATOR,
        tenant_id: null,
        email: EMAIL,
        first_name: 'Practice',
        last_name: 'Owner',
      },
    });
    expect(
      await bootstrapFirstPlatformOperator(db.prisma, {
        principalId: OPERATOR,
        reason: 'prerequisite fixture',
      }),
    ).toMatchObject({ ok: true });
    await db.prisma.mfa_factor_bindings.create({
      data: {
        id: FACTOR,
        user_id: OPERATOR,
        provider_factor_id: 'provider-factor-1',
        status: 'ACTIVE',
        provenance: 'BOOTSTRAP',
        factor_version: 1,
        activated_at: new Date(),
      },
    });
    await db.prisma
      .$executeRaw`INSERT INTO auth.users (id, email) VALUES (${OTHER}::uuid, 'operator2@practice.example')`;
    await db.prisma.profiles.create({ data: { id: OTHER, status: 'active' } });
    await db.prisma.public_users.create({
      data: {
        id: OTHER,
        tenant_id: null,
        email: 'operator2@practice.example',
        first_name: 'Practice',
        last_name: 'Operator',
      },
    });
    const operatorGrant = await db.prisma.access_grants.findFirstOrThrow({
      where: { principal_id: OPERATOR, role: 'platform_operator' },
    });
    await db.prisma.access_grants.create({
      data: {
        ...operatorGrant,
        id: '20000000-0000-4000-8000-000000000006',
        principal_id: OTHER,
        granted_by: OPERATOR,
        intent_id: '20000000-0000-4000-8000-000000000007',
        grant_key: 'c'.repeat(64),
      },
    });
    await db.prisma.mfa_factor_bindings.create({
      data: {
        id: OTHER_FACTOR,
        user_id: OTHER,
        provider_factor_id: 'provider-factor-2',
        status: 'ACTIVE',
        provenance: 'BROWSER_ENROLMENT',
        factor_version: 1,
        activated_at: new Date(),
        enrolment_session_id: '20000000-0000-4000-8000-000000000009',
        enrolment_generation: 0,
        enrolment_handle_digest: 'test-handle-1',
        pending_expires_at: new Date(Date.now() + 60_000),
      },
    });
    session = signInRuntime(db.prisma);
    session.provider.password.mockImplementation((email, password) => {
      if (
        email !==
          (principalId === OTHER ? 'operator2@practice.example' : EMAIL) ||
        password !== PASSWORD
      )
        throw new Error('fixture password refused');
      return Promise.resolve({
        accessToken: 'practice-access-canary',
        refreshToken: 'practice-refresh-canary',
      });
    });
    const validate =
      session.strategy.validateProviderAccessToken.getMockImplementation();
    if (!validate) throw new Error('fixture validator missing');
    session.strategy.validateProviderAccessToken.mockImplementation(
      async (value) => {
        const principal = await validate(value);
        principal.sub = principalId;
        principal.userId = principalId;
        principal.tenant_id = tenantId;
        carrySnapshot(principal, snapshot(tenantId, principalId));
        return principal;
      },
    );
    const custody = new BffMfaCustody(db.prisma, session.crypto, [
      {
        id: 'test1',
        handleKey: Buffer.alloc(32, 19),
        encryptionKey: Buffer.alloc(32, 27),
      },
    ]);
    class Provider extends DisabledWebCeremonyProvider {
      async assure(
        ctx: CeremonyContext,
        factor: string,
        code: string,
        password?: string,
        consume?: (tx: Prisma.TransactionClient) => Promise<boolean>,
      ) {
        if (
          !['provider-factor-1', 'provider-factor-2'].includes(factor) ||
          code === '000000' ||
          (password !== undefined && password !== PASSWORD)
        )
          return false;
        const before = await custody.capture(ctx);
        await custody.grant(
          ctx,
          before,
          'provider-session-1',
          factor,
          before.credentials,
          code,
          consume,
        );
        return true;
      }
    }
    const ceremonies = createWebCeremoniesRuntime(
      ceremonyEnv,
      session.runtime,
      db.prisma,
      new Provider(),
    );
    if (!ceremonies) throw new Error('ceremony runtime missing');
    productionMfa = ceremonies.mfa;
    const runtime = {
      ...ceremonies,
      mfa: new MfaCeremony({
        bindings: new MfaBindingStore(db.prisma),
        budget: new CeremonyBudgetStore(
          db.prisma,
          loadWebCeremonyLimits(ceremonyEnv),
        ),
        provider: new Provider(),
        elevations: new SessionElevationStore(db.prisma),
        sessions: session.store,
        signals: ceremonies.signals,
        now: () => mfaNow,
        pendingElevation: async (ctx, factorRef) =>
          (await pendingElevation(db.prisma, ctx))?.factorRef === factorRef,
      }),
    };
    const store = new ReleaseAuthorityStore(db.prisma);
    const provisioning = new TenantProvisioningService(
      db.prisma,
      new AuditService(db.prisma),
      roleGrantInvitationPorts(db.prisma),
    );
    const control = new ReleaseAuthorityControlService(
      new ReleaseAuthorityAdmissionStore(db.prisma),
      store,
      runtimeControlAuthority(
        new ReleaseControlOperatorSessionSource(db.prisma),
        bootControlContextSource(boot),
        boot,
      ),
      {
        revokeKey: async () => {
          throw new Error('unserved');
        },
        changeCohort: async () => {
          throw new Error('unserved');
        },
      },
    );
    const module = await Test.createTestingModule({
      controllers,
      providers: [
        Reflector,
        SupabaseGuard,
        RolesGuard,
        ControlPlanePrerequisiteAdmission,
        { provide: PrismaService, useValue: db.prisma },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: boot },
        { provide: ReleaseAuthorityStore, useValue: store },
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: session.runtime },
        { provide: WEB_CEREMONIES_RUNTIME, useValue: runtime },
        { provide: ReleaseAuthorityControlService, useValue: control },
        { provide: TenantProvisioningService, useValue: provisioning },
        { provide: TenantLifecycleService, useValue: {} },
        {
          provide: AbuseBudgetService,
          useValue: {
            reserve: async () => ({
              allowed: true,
              suppressAmplification: false,
              configVersion: 'fixture',
            }),
          },
        },
      ],
    })
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    prerequisites = module.get(ControlPlanePrerequisiteAdmission);
    const gate = new ReleaseAuthorityGate(store, boot, prerequisites);
    denial = jest.spyOn(gate, 'deny');
    app = module.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalGuards(
      new ReleaseAdmissionGuard(new Reflector(), undefined, undefined, gate),
      new BffIntakeGate(new Reflector(), session.runtime),
    );
    app.useGlobalInterceptors(new ReleaseAuthorityFenceInterceptor(gate));
    await app.init();
    const parsed: unknown = JSON.parse(practice.artifact_bytes);
    if (
      !isPlainObject(parsed) ||
      !isPlainObject(parsed.body) ||
      typeof parsed.body.schema !== 'string'
    )
      throw new Error('artifact fixture malformed');
    artifact = signEnvelope(
      {
        ...parsed.body,
        schema: parsed.body.schema,
        artifact_manifest_id: 'prerequisite-artifact-1',
      },
      [practice.owner],
    );
    const intent = {
      intent_id: 'prereq-artifact-1',
      request_id: 'prereq-request-1',
      actor_ref: OPERATOR,
    };
    body = {
      purpose: 'PLATFORM_RELEASE_CONTROL',
      bound_operation: 'control-plane:release-authority.admit-artifact',
      factor_ref: FACTOR,
      password: PASSWORD,
      code: '111111',
      evidence_digest: sha256Digest(artifact),
      idempotency_key: admissionIdempotencyKey(
        'ADMIT_ARTIFACT',
        practice.target_key,
        sha256Digest(artifact),
        intent,
      ),
    };
  });
  afterAll(async () => {
    await app?.close();
    await db?.stop();
    jest.restoreAllMocks();
    process.env = saved;
  });
  beforeEach(() => {
    principalId = OPERATOR;
    tenantId = null;
    jest.clearAllMocks();
  });

  async function login() {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/login')
      .set(BROWSER)
      .send({
        email: principalId === OTHER ? 'operator2@practice.example' : EMAIL,
        password: PASSWORD,
      });
    expect(response.status).toBe(200);
    updateHeaders(response.headers['set-cookie'][0]);
    console.info('PREREQ_HTTP operator_sign_in=200 baseline_operations=3');
  }
  function updateHeaders(cookie: string) {
    const handle = cookie.split(';')[0].split('=')[1];
    headers = {
      ...BROWSER,
      Cookie: cookie.split(';')[0],
      'X-BP-CSRF': session.runtime.policy.csrfToken(handle),
    };
  }

  it('release owner signs in, passes session-bound MFA, elevates and admits an artifact once', async () => {
    await login();
    const pending = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send({ ...body, code: '000000' });
    expect(pending.status).toBe(401);
    expect(pending.body.error.code).toBe('AUTH.MFA.VERIFICATION_FAILED');
    mfaNow = Date.now() - 60_000;
    const mfa = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/mfa/challenge')
      .set(headers)
      .send({ factor_ref: FACTOR, code: '222222' });
    expect(mfa.status).toBe(200);
    updateHeaders(mfa.headers['set-cookie'][0]);
    mfaNow += 30_000;
    const verification = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/mfa/verify')
      .set(headers)
      .send({ factor_ref: FACTOR, code: '333333' });
    expect(verification.status).toBe(200);
    expect(verification.body.status).toBe('VERIFIED');
    updateHeaders(verification.headers['set-cookie'][0]);
    const elevation = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send(body);
    expect(elevation.status).toBe(200);
    updateHeaders(elevation.headers['set-cookie'][0]);
    const operation = {
      document: artifact,
      intent_id: 'prereq-artifact-1',
      request_id: 'prereq-request-1',
      actor_ref: OPERATOR,
    };
    const substituted = await request(app.getHttpServer())
      .post('/api/v1/release-authority/manifests/admit-profile')
      .set(headers)
      .send(operation);
    expect(substituted.status).toBe(503);
    expect(denial).toHaveBeenCalledWith('BINDING_MISMATCH');
    const changedEvidence = await request(app.getHttpServer())
      .post('/api/v1/release-authority/manifests/admit-artifact')
      .set(headers)
      .send({ ...operation, document: `${artifact} ` });
    expect(changedEvidence.status).toBe(403);
    expect(changedEvidence.body.error.code).toBe(
      'RELEASE_AUTHORITY_OPERATOR_SESSION_REQUIRED',
    );
    const unspent = await db.prisma.session_elevations.findFirstOrThrow({
      where: { user_id: OPERATOR, bound_idempotency_key: body.idempotency_key },
    });
    expect(unspent.consumed_at).toBeNull();
    const admitted = await request(app.getHttpServer())
      .post('/api/v1/release-authority/manifests/admit-artifact')
      .set(headers)
      .send(operation);
    expect(admitted.status).toBe(201);
    expect(admitted.body.outcome).toBe('ADMITTED');
    const consumed = await db.prisma.session_elevations.findFirst({
      where: { user_id: OPERATOR, bound_idempotency_key: body.idempotency_key },
    });
    expect(consumed?.consumed_at).not.toBeNull();
    expect(consumed?.revoked_at).not.toBeNull();
    const replay = await request(app.getHttpServer())
      .post('/api/v1/release-authority/manifests/admit-artifact')
      .set(headers)
      .send(operation);
    expect(replay.status).toBe(403);
    expect(replay.body.error.code).toBe(
      'RELEASE_AUTHORITY_OPERATOR_SESSION_REQUIRED',
    );
    expect(
      await db.prisma.control_plane_audit_facts.count({
        where: {
          action: 'release.control.prerequisite',
          outcome_code: 'ADMITTED',
        },
      }),
    ).toBeGreaterThan(0);
    console.info(
      'PREREQ_HTTP mfa_challenge=200 mfa_verify=200 bound_elevation=200 admit_artifact=201 consumed=true replay=403',
    );
  });

  it.each(['v2', 'v3'] as const)(
    'refuses and audits an omitted prerequisite in an installed %s boot source',
    async (version) => {
      // The installed execution registry is a getter; retain it and replace
      // only boot inputs used by the real prerequisite admission path.
      const inputs = (source: ReleaseAuthorityBootSource) => ({
        policy_bytes: source.policy_bytes,
        anchor_digest: source.anchor_digest,
        observation: source.observation,
        catalogue: source.catalogue,
        target: source.target,
        artifact_manifest_digest: source.artifact_manifest_digest,
      });
      const original = inputs(boot);
      const originalEnv = { ...process.env };
      const generated = version === 'v2' ? practice : practiceV3;
      try {
        Object.assign(process.env, generated.env);
        const installed = version === 'v2' ? boot : bootV3;
        expect(installed.policy_bytes).not.toBeNull();
        expect(
          verifyInstalledBootPolicy(
            installed.policy_bytes,
            installed.anchor_digest,
            installed.observation,
          ).ok,
        ).toBe(true);
        await login();
        Object.assign(boot, inputs(installed));
        const before = await db.prisma.control_plane_audit_facts.count({
          where: {
            action: 'release.control.prerequisite',
            outcome_code: 'ADMITTED',
          },
        });
        // Reach validation after real admission without spending the shared
        // provider-failure budget or rotating its single-use MFA proof.
        const positive = await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/elevate')
          .set(headers)
          .send({ ...body, code: undefined });
        expect(positive.status).toBe(400);
        expect(
          await db.prisma.control_plane_audit_facts.count({
            where: {
              action: 'release.control.prerequisite',
              outcome_code: 'ADMITTED',
            },
          }),
        ).toBeGreaterThan(before);

        const omitted =
          'control-plane-prerequisite:POST /api/v1/auth/web-session/elevate';
        expect(generated.policy.control_plane_operations).toContain(omitted);
        const policy = {
          ...generated.policy,
          control_plane_operations:
            generated.policy.control_plane_operations.filter(
              (operation) => operation !== omitted,
            ),
        };
        boot.policy_bytes = JSON.stringify(policy);
        boot.anchor_digest = sha256Digest(boot.policy_bytes);
        if (!boot.observation) throw new Error('installed observation missing');
        const publicRoot = ed25519PublicKey(generated.root.publicKeyB64);
        if (!publicRoot) throw new Error('fixture public root missing');
        // A genuine root signature cannot override the separate exact-list rule.
        const receipt = signEnvelope(
          {
            schema: BOOT_INSTALLATION_RECEIPT_SCHEMA,
            boot_policy_digest: boot.anchor_digest,
            verifier_digest: policy.verifier_digest,
            build_provenance_digest: boot.observation.build_provenance_digest,
            target_key: generated.target_key,
            root_key_id: generated.root.key_id,
            owner_ref: 'practice-owner-1',
            issued_at: new Date().toISOString(),
            anti_rollback_version: policy.policy_version,
            idempotency_key: 'idem-0001',
          },
          [generated.root],
        );
        expect(
          verifyBootInstallationReceipt(receipt, {
            policy,
            policy_digest: boot.anchor_digest,
            anchor_digest: boot.anchor_digest,
            observation: boot.observation,
            root: {
              key_id: generated.root.key_id,
              public_key_b64: generated.root.publicKeyB64,
              key: publicRoot,
            },
            now_ms: Date.now(),
          }).ok,
        ).toBe(true);
        const verdict = verifyInstalledBootPolicy(
          boot.policy_bytes,
          boot.anchor_digest,
          boot.observation,
        );
        expect(verdict).toEqual({
          ok: false,
          findings: ['CONTROL_PLANE_LIST_NOT_EXACT'],
        });
        const since = new Date();
        const response = await request(app.getHttpServer())
          .post('/api/v1/auth/web-session/elevate')
          .set(headers)
          .send(body);
        expect(response.status).toBe(503);
        expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
        const facts = await db.prisma.control_plane_audit_facts.findMany({
          where: {
            action: 'release.control.prerequisite',
            created_at: { gte: since },
          },
        });
        expect(facts).toEqual([
          expect.objectContaining({ outcome_code: 'BOOT_AUTHORITY_REFUSED' }),
        ]);
        console.info(
          `PREREQ_POLICY ${version} receipt_signature=valid refusal=CONTROL_PLANE_LIST_NOT_EXACT status=${response.status} audit=${facts[0].outcome_code}`,
        );
      } finally {
        Object.assign(boot, original);
        process.env = originalEnv;
      }
    },
  );

  it('does not complete a pending elevation that expires after it was read', async () => {
    await login();
    const material = await session.store.load(headers.Cookie.split('=')[1]);
    const ctx: CeremonyContext = {
      userId: OPERATOR,
      tenantId: null,
      role: 'authenticated',
      sessionId: material.binding.sessionId,
      generation: material.binding.generation,
      handleDigest: 'test-handle-1',
    };
    await beginPendingElevation(
      db.prisma,
      ctx,
      prerequisiteBinding(body)!,
      FACTOR,
    );
    const binding = await pendingElevation(db.prisma, ctx);
    expect(binding).toMatchObject(prerequisiteBinding(body)!);
    if (!binding) throw new Error('pending binding missing');
    await db.prisma.$executeRaw`UPDATE public.control_plane_pending_elevations
      SET expires_at = clock_timestamp() - interval '1 second'
      WHERE session_id = ${ctx.sessionId}::uuid`;
    expect(await pendingElevation(db.prisma, ctx)).toBeNull();
    await completePendingElevation(db.prisma, ctx, binding);
    const expired = await db.prisma.$queryRaw<
      Array<{ completed_at: Date | null }>
    >`
      SELECT completed_at FROM public.control_plane_pending_elevations
      WHERE session_id = ${ctx.sessionId}::uuid`;
    expect(expired).toEqual([{ completed_at: null }]);
    expect(await pendingElevation(db.prisma, ctx, true)).toBeNull();
    await beginPendingElevation(db.prisma, ctx, binding, FACTOR);
    await completePendingElevation(db.prisma, ctx, binding);
    expect(await pendingElevation(db.prisma, ctx, true)).toEqual(binding);
    // Completed but unexpired: it is never pending again, so MFA cannot rerun on spent evidence.
    expect(await pendingElevation(db.prisma, ctx)).toBeNull();
  });

  it('prerequisite audit, completion and operation-binding storage failures refuse with a typed unavailable response', async () => {
    await login();
    const audit = jest
      .spyOn(prerequisites, 'audit')
      .mockRejectedValueOnce(new Error('audit unavailable'));
    try {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .set(headers)
        .send(body);
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(denial).toHaveBeenCalledWith('PREREQUISITE_UNAVAILABLE');
    } finally {
      audit.mockRestore();
    }
    const completion = jest
      .spyOn(prerequisites, 'completeAdmission')
      .mockRejectedValueOnce(new Error('completion unavailable'));
    try {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .set(headers)
        .send(body);
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(denial).toHaveBeenCalledWith('PREREQUISITE_UNAVAILABLE');
    } finally {
      completion.mockRestore();
    }
    const binding = jest
      .spyOn(prerequisites, 'acceptsOperation')
      .mockRejectedValueOnce(new Error('binding unavailable'));
    try {
      const response = await request(app.getHttpServer())
        .post('/api/v1/release-authority/manifests/admit-artifact')
        .set(headers)
        .send({});
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      expect(binding).toHaveBeenCalledTimes(1);
      expect(denial).toHaveBeenCalledWith('PREREQUISITE_UNAVAILABLE');
    } finally {
      binding.mockRestore();
    }
  });

  it('the production ceremony factory never verifies an active factor without server-side pending elevation', async () => {
    await expect(
      productionMfa.verify(
        {
          userId: OPERATOR,
          tenantId: null,
          role: 'authenticated',
          sessionId: '20000000-0000-4000-8000-000000000099',
          generation: 1,
          handleDigest: 'test-handle-1',
        },
        FACTOR,
        '000000',
      ),
    ).rejects.toEqual(mfaFactorNotPending());
  });

  it('non-owner platform principal cannot obtain release-control elevation', async () => {
    principalId = OTHER;
    await login();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send({ ...body, factor_ref: OTHER_FACTOR });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    principalId = OPERATOR;
  });

  it('revoked release owner cannot obtain release-control elevation', async () => {
    const owner = await db.prisma.access_grants.findFirstOrThrow({
      where: { principal_id: OPERATOR, role: 'platform_release_owner' },
    });
    await db.prisma.access_grants.update({
      where: { id: owner.id },
      data: { status: 'REVOKED' },
    });
    try {
      await login();
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .set(headers)
        .send(body);
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    } finally {
      await db.prisma.access_grants.update({
        where: { id: owner.id },
        data: { status: 'ACTIVE' },
      });
    }
  });

  it('operator without release ownership obtains lifecycle elevation and provisions the first school', async () => {
    principalId = OTHER;
    // Seeds a test value into the environment (FR-020 scans for reads of inventoried secrets; this is a seed).
    Object.assign(process.env, ceremonyEnv, { ENCRYPTION_KEY: 'test-key-1' });
    const dto: DomainPersistenceProvisionTenantDto = {
      intent_id: '20000000-0000-4000-8000-000000000008',
      country_code: 'KE',
      institution_type: 'secondary',
      institution_name: 'Prerequisite school',
      topology: 'STANDALONE',
      owner_contact_email: 'owner@school.example',
      legal_ack: true,
    };
    await db.prisma.country_presets.upsert({
      where: { id: 'KE' },
      create: {
        id: 'KE',
        name: 'Kenya',
        currency: 'KES',
        timezone: 'Africa/Nairobi',
      },
      update: {},
    });
    const binding = provisioningBinding(dto);
    await login();
    const elevation = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send({
        purpose: 'PLATFORM_TENANT_LIFECYCLE',
        bound_operation: 'control-plane:platform.tenant.provision',
        factor_ref: OTHER_FACTOR,
        password: PASSWORD,
        code: '444444',
        idempotency_key: binding.idempotencyKey,
        evidence_digest: binding.evidenceDigest,
      });
    expect(elevation.status).toBe(200);
    updateHeaders(elevation.headers['set-cookie'][0]);
    const response = await request(app.getHttpServer())
      .post('/api/v1/platform/tenants/provision')
      .set(headers)
      .send(dto);
    console.info(
      `PREREQ_HTTP first_school status=${response.status} code=${response.body.error?.code ?? 'none'} durable_tenants=${await db.prisma.tenants.count()}`,
    );
    expect(response.status).toBe(201);
    expect(response.body.state).toBe('COMMITTED');
    expect(await db.prisma.tenants.count()).toBe(1);
    expect(
      await db.prisma.schools.count({
        where: { tenant_id: response.body.tenant_id },
      }),
    ).toBe(1);
    const spent = await db.prisma.session_elevations.findFirstOrThrow({
      where: { user_id: OTHER, bound_idempotency_key: binding.idempotencyKey },
    });
    expect(spent.consumed_at).not.toBeNull();
    expect(spent.revoked_at).not.toBeNull();
    principalId = OPERATOR;
    console.info(
      'PREREQ_HTTP lifecycle_elevation=200 first_school=201 durable_tenants=1 durable_schools=1 consumed=true',
    );
  });

  it('a tenant-bound session is refused even for a live release owner', async () => {
    tenantId = (await db.prisma.tenants.findFirstOrThrow()).id;
    await login();
    const since = new Date();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send(body);
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(denial).toHaveBeenCalledWith('NOT_ENABLED');
    expect(
      await db.prisma.control_plane_audit_facts.findMany({
        where: {
          action: 'release.control.prerequisite',
          created_at: { gte: since },
        },
      }),
    ).toEqual([
      expect.objectContaining({ outcome_code: 'PREREQUISITE_REFUSED' }),
    ]);
  });

  it('an authenticated web session is required, never a Bearer or client principal flag', async () => {
    for (const extra of [{}, { Authorization: 'Bearer test-token-1' }]) {
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .set({ ...BROWSER, ...extra })
        .send(body);
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('AUTH.SESSION.REQUIRED');
    }
  });

  it('the normal same-session CSRF contract remains mandatory', async () => {
    await login();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set({ ...headers, 'X-BP-CSRF': 'test-token-1' })
      .send(body);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(
      await db.prisma.control_plane_audit_facts.count({
        where: {
          action: 'release.control.prerequisite',
          outcome_code: 'PREREQUISITE_REFUSED',
        },
      }),
    ).toBeGreaterThan(0);
  });

  it('MFA pending state belongs to the server-side session, never a client flag', async () => {
    await login();
    const pending = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send({ ...body, code: '000000' });
    expect(pending.status).toBe(401);
    await login();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/mfa/challenge')
      .set(headers)
      .send({ factor_ref: FACTOR, code: '666666', pending_elevation: true });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  });

  it('a lifecycle elevation bound to another operation remains profile-gated', async () => {
    await login();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send({
        ...body,
        purpose: 'PLATFORM_TENANT_LIFECYCLE',
        bound_operation: 'control-plane:platform.tenant.archive',
      });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  });

  it('a new first-school lifecycle elevation is refused after a school exists', async () => {
    principalId = OTHER;
    await login();
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/web-session/elevate')
      .set(headers)
      .send({
        ...body,
        purpose: 'PLATFORM_TENANT_LIFECYCLE',
        factor_ref: OTHER_FACTOR,
        bound_operation: 'control-plane:platform.tenant.provision',
        idempotency_key: sha256Digest('second-school'),
        evidence_digest: sha256Digest('second-school-evidence'),
      });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  });

  it('every mounted controller route outside the literal lists remains profile-gated', async () => {
    await login();
    const allowed = new Set([
      ...CONTROL_PLANE_PREREQUISITE_ROUTES.map(([m, p]) => `${m} ${p}`),
      ...CONTROL_PLANE_V2_ROUTES.map(([m, p]) => `${m} ${p}`),
      ...['login', 'refresh', 'logout'].map(
        (route) => `POST /api/v1/auth/web-session/${route}`,
      ),
    ]);
    const bindings = discoverReleaseControllers(controllers)
      .flatMap((controller) =>
        controller.handlers.flatMap((handler) =>
          handlerBindings(controller.metatype, handler),
        ),
      )
      .filter((binding) => !allowed.has(binding));
    expect(bindings.length).toBeGreaterThan(0);
    for (const binding of bindings) {
      const [method, template] = binding.split(' ');
      const path = template.replace(
        /:[A-Za-z]+/g,
        '20000000-0000-4000-8000-000000000008',
      );
      const http = request(app.getHttpServer());
      const response = await (
        method === 'GET' ? http.get(path) : http.post(path)
      )
        .set(headers)
        .send({});
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      console.info(
        `PREREQ_REFUSED ${binding} status=${response.status} code=${response.body.error.code}`,
      );
    }
  });

  it('no boot signature receipt opens no prerequisite or control route', async () => {
    const env = { ...practice.env };
    delete env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE;
    delete env.BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST;
    const missing = await bootReleaseAuthority(
      db.prisma,
      new ReleaseAuthorityBootInstallationStore(db.prisma),
      env,
      { artifactRoot: practice.artifact_root },
    );
    expect(missing.policy_bytes).toBeNull();
    const original = boot.policy_bytes;
    boot.policy_bytes = missing.policy_bytes;
    try {
      for (const [method, template] of [
        ...CONTROL_PLANE_PREREQUISITE_ROUTES,
        ...CONTROL_PLANE_V2_ROUTES,
      ]) {
        const path = template.replace(':intentId', 'prereq-artifact-1');
        const http = request(app.getHttpServer());
        const response = await (
          method === 'GET' ? http.get(path) : http.post(path)
        )
          .set(headers)
          .send(body);
        expect(response.status).toBe(503);
        expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      }
    } finally {
      boot.policy_bytes = original;
    }
  });

  it.each(['challenge', 'verify'])(
    'MFA %s without a pending elevation is refused',
    async (route) => {
      await login();
      const response = await request(app.getHttpServer())
        .post(`/api/v1/auth/web-session/mfa/${route}`)
        .set(headers)
        .send({ factor_ref: FACTOR, code: '333333' });
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    },
  );

  it.each([
    { purpose: 'PLATFORM_ROLE_GRANT' },
    { bound_operation: 'control-plane:platform.tenant.provision' },
    { idempotency_key: undefined },
    { evidence_digest: undefined },
    { bound_operation: undefined },
  ])(
    'refuses a purpose or operation binding outside the closed table: %j',
    async (change) => {
      await login();
      const response = await request(app.getHttpServer())
        .post('/api/v1/auth/web-session/elevate')
        .set(headers)
        .send({ ...body, ...change });
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    },
  );

  it.each([
    'mfa/enroll',
    'mfa/replace',
    'recovery/start',
    'recovery/complete',
    'setup/complete',
  ])('never opens %s under the boot baseline', async (route) => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/auth/web-session/${route}`)
      .set(headers)
      .send({});
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  });
});
