/** INV-AUTHZ-131: unit decisions supplement, never replace, the SQL/HTTP proof. */
import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpException,
  Post,
} from '@nestjs/common';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import * as mfaDto from '../auth/web-ceremonies/dto/web-ceremony-mfa.dto';
import { CONTROL_PLANE_V4_PREREQUISITE_BINDINGS } from './boot-policy-v4.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_OPERATIONS,
} from './boot-policy-v3.helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  CONTROL_PLANE_V4_OPERATIONS,
  COHORT_CHANGE_OPERATION,
  COHORT_CHANGE_ROUTE_ID,
} from './boot-policy-v4.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import { ModuleRef, Reflector } from '@nestjs/core';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { buildExecutionRegistry } from './release-authority-execution-registry.helper';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { deploymentTargetKey } from './release-authority.types';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { BFF_WEB_SESSION_RUNTIME } from '../auth/bff-web-session.token';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import type { CeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import * as roleGrants from '../auth/role-grants/role-grant.resolver';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CONTROL_PLANE_PREREQUISITE_BINDINGS,
  CONTROL_PLANE_PREREQUISITE_ROUTES,
  CONTROL_PLANE_V2_OPERATIONS,
  BOOT_POLICY_V2_SCHEMA,
} from './boot-policy-v2.helper';
import {
  controlBootAdmission,
  prerequisiteFailure,
} from './control-plane-boot-admission.helper';
import {
  beginPendingElevation,
  completePendingElevation,
  pendingElevation,
} from './control-plane-pending-elevation.helper';
import {
  ControlPlanePrerequisiteAdmission,
  prerequisiteRoute,
} from './control-plane-prerequisite-admission.helper';
import {
  prerequisiteBinding,
  prerequisiteOperation,
} from './control-plane-prerequisite-binding.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import { RELEASE_AUTHORITY_BOOT } from './release-authority-gate.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from './practice-release-stack.helper';
import {
  controlPlaneHttpAuthority,
  controlPlaneHttpSession,
} from './testing/control-plane-http.fixtures';

const ELEVATE = 'backend:POST /api/v1/auth/web-session/elevate';
const CHALLENGE = 'backend:POST /api/v1/auth/web-session/mfa/challenge';
const FACTOR = '00000000-0000-4000-8000-000000000006';
const input = (
  operation = 'control-plane:release-authority.admit-artifact',
  purpose = 'PLATFORM_RELEASE_CONTROL',
) => ({
  bound_operation: operation,
  purpose,
  idempotency_key: sha256Digest('idem-0001'),
  evidence_digest: sha256Digest('evidence-0001'),
  factor_ref: FACTOR,
});
const context: CeremonyContext = {
  userId: '00000000-0000-4000-8000-000000000001',
  tenantId: null,
  role: 'authenticated',
  sessionId: '00000000-0000-4000-8000-000000000002',
  generation: 1,
  handleDigest: 'test-handle-digest',
};
const pendingRow = () => ({
  operation: 'control-plane:release-authority.admit-artifact',
  purpose: 'PLATFORM_RELEASE_CONTROL',
  idempotency_key: sha256Digest('idem-0001'),
  evidence_digest: sha256Digest('evidence-0001'),
  factor_ref: FACTOR,
});

@Controller('auth/web-session')
class ValidatedAdmissionController {
  static admit: (body: mfaDto.WebCeremonyElevateDto) => Promise<boolean>;

  @Post('elevate')
  @HttpCode(200)
  async elevate(@Body() body: mfaDto.WebCeremonyElevateDto) {
    return { admitted: await ValidatedAdmissionController.admit(body) };
  }
}

async function fixture() {
  const authority = controlPlaneHttpAuthority();
  const policy = {
    ...authority.v1,
    schema: BOOT_POLICY_V2_SCHEMA,
    keys: authority.v1.keys.map((key) => ({
      ...key,
      key_id: `practice-${key.key_id}`,
    })),
    key_registry_root: 'practice-key-root',
    recovery_root: 'practice-recovery-root',
    deployment_targets: [
      {
        kind: 'SELF_HOSTED' as const,
        instance_id: 'test-instance-1',
        environment: 'practice-unit',
      },
    ],
    control_plane_operations: [...CONTROL_PLANE_V2_OPERATIONS],
    runtime: {
      profile_contract_digest: sha256Digest('profile-contract'),
      bootstrap_baseline_digest: sha256Digest('baseline'),
      bootstrap_contract_digest: sha256Digest('bootstrap-contract'),
    },
  };
  authority.boot.policy_bytes = JSON.stringify(policy);
  authority.boot.anchor_digest = sha256Digest(authority.boot.policy_bytes);
  authority.boot.target = policy.deployment_targets[0];
  authority.boot.observation = {
    ...authority.boot.observation!,
    target: policy.deployment_targets[0],
  };
  expect(
    verifyInstalledBootPolicy(
      authority.boot.policy_bytes,
      authority.boot.anchor_digest,
      authority.boot.observation,
    ).ok,
  ).toBe(true);
  const session = controlPlaneHttpSession();
  session.access_grants.rows.push({
    ...session.access_grants.rows[0],
    id: 'owner-grant',
    role: 'platform_release_owner',
  });
  Object.assign(session.elevation.mfa_factor_bindings.rows[0], { id: FACTOR });
  const query = jest.fn(async () => [pendingRow()]);
  const execute = jest.fn(async () => 1);
  const db = asPrisma({
    ...session.db,
    $queryRaw: query,
    $executeRaw: execute,
  });
  const module = await Test.createTestingModule({
    controllers: [ValidatedAdmissionController],
    providers: [
      ControlPlanePrerequisiteAdmission,
      { provide: PrismaService, useValue: db },
      { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
      { provide: ReleaseAuthorityStore, useValue: authority.store },
      {
        provide: BFF_WEB_SESSION_RUNTIME,
        useValue: {
          policy: session.policy,
          authenticator: session.authenticator,
        },
      },
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          context: {
            policy: session.policy,
            store: session.store,
            crypto: session.crypto,
          },
        },
      },
    ],
  }).compile();
  const admission = module.get(ControlPlanePrerequisiteAdmission);
  const requestContext = (body: unknown = input()) => {
    const request = {
      method: 'POST',
      route: { path: '/api/v1/auth/web-session/elevate' },
      body,
      headers: Object.fromEntries(
        Object.entries(session.headers).map(([key, value]) => [
          key.toLowerCase(),
          value,
        ]),
      ),
      rawHeaders: Object.entries(session.headers).flatMap(([key, value]) => [
        key,
        value,
      ]),
    };
    return new ExecutionContextHost(
      [request, { set: jest.fn(), setHeader: jest.fn() }],
      ElevationCeremonyController,
      ElevationCeremonyController.prototype.elevate,
    );
  };
  return {
    authority,
    session,
    db,
    query,
    execute,
    module,
    admission,
    requestContext,
  };
}

function installPolicy(
  f: Awaited<ReturnType<typeof fixture>>,
  version: 2 | 3 | 4,
) {
  const policy = {
    ...JSON.parse(f.authority.boot.policy_bytes!),
    schema:
      version === 4
        ? BOOT_POLICY_V4_SCHEMA
        : version === 3
          ? BOOT_POLICY_V3_SCHEMA
          : BOOT_POLICY_V2_SCHEMA,
    control_plane_operations:
      version === 4
        ? CONTROL_PLANE_V4_OPERATIONS
        : version === 3
          ? CONTROL_PLANE_V3_OPERATIONS
          : CONTROL_PLANE_V2_OPERATIONS,
  };
  const ids = new Set([
    ...f.authority.boot.observation!.catalogue_ids,
    ...SCHEDULED_CONTROL_PLANE_JOBS.map((job) => `backend:GET ${job.path}`),
    COHORT_CHANGE_ROUTE_ID,
  ]);
  f.authority.boot.policy_bytes = JSON.stringify(policy);
  f.authority.boot.anchor_digest = sha256Digest(f.authority.boot.policy_bytes);
  f.authority.boot.observation = {
    ...f.authority.boot.observation!,
    catalogue_ids: ids,
  };
  f.authority.boot.catalogue = { ...f.authority.boot.catalogue!, ids };
  expect(
    verifyInstalledBootPolicy(
      f.authority.boot.policy_bytes,
      f.authority.boot.anchor_digest,
      f.authority.boot.observation,
    ).ok,
  ).toBe(true);
}

describe('operation-keyed prerequisite input', () => {
  it('selects only the installed policy table, never scheduler credentials or unknown schemas', () => {
    const invitation = input(
      'identity.platform_administrator.invitation_issue',
      'PLATFORM_ROLE_GRANT',
    );
    expect(
      prerequisiteBinding(invitation, BOOT_POLICY_V4_SCHEMA),
    ).toMatchObject({ purpose: 'PLATFORM_ROLE_GRANT' });
    for (const schema of [
      BOOT_POLICY_V2_SCHEMA,
      BOOT_POLICY_V3_SCHEMA,
      'unknown',
    ])
      expect(prerequisiteBinding(invitation, schema)).toBeNull();
    expect(prerequisiteBinding(input(), 'unknown')).toBeNull();
    for (const schema of [BOOT_POLICY_V2_SCHEMA, BOOT_POLICY_V3_SCHEMA])
      expect(prerequisiteBinding(input(), schema)).not.toBeNull();
    expect(prerequisiteOperation('control-plane:scheduler.jobs.drain')).toBe(
      false,
    );
    expect(
      prerequisiteBinding(input('control-plane:scheduler.jobs.drain')),
    ).toBeNull();
  });
  it.each(Object.entries(CONTROL_PLANE_PREREQUISITE_BINDINGS))(
    'accepts only the literal purpose for %s',
    (operation, [purpose]) => {
      expect(prerequisiteOperation(operation)).toBe(true);
      expect(prerequisiteBinding(input(operation, purpose))).toEqual({
        operation,
        purpose,
        idempotencyKey: sha256Digest('idem-0001'),
        evidenceDigest: sha256Digest('evidence-0001'),
      });
      expect(
        prerequisiteBinding(input(operation, 'SESSION_SENSITIVE')),
      ).toBeNull();
    },
  );
  it.each([
    null,
    [],
    {},
    'client flag',
    { bound_operation: 'toString' },
    { ...input(), idempotency_key: 'not-a-digest' },
    { ...input(), evidence_digest: null },
  ])('refuses malformed binding %p', (body) => {
    expect(prerequisiteBinding(body)).toBeNull();
  });
  it.each(CONTROL_PLANE_PREREQUISITE_ROUTES)(
    'matches exactly %s %s',
    (method, path) => {
      expect(prerequisiteRoute(`backend:${method} ${path}`)).toBe(
        `control-plane-prerequisite:${method} ${path}`,
      );
      expect(prerequisiteRoute(`backend:GET ${path}`)).toBeNull();
    },
  );
  it('has no null, suffix, query, enrollment or client-derived route admission', () => {
    for (const operation of [
      null,
      `${ELEVATE}/extra`,
      `${ELEVATE}?allow=1`,
      'backend:POST /api/v1/auth/web-session/mfa/enroll',
    ])
      expect(prerequisiteRoute(operation)).toBeNull();
    expect(prerequisiteOperation(null)).toBe(false);
  });
});

describe('durable pending elevation state', () => {
  it('reads one validated operation and refuses a tenant, absent/ambiguous or corrupt record', async () => {
    const query = jest.fn(async () => [pendingRow()]);
    const db = asPrisma({ $queryRaw: query });
    expect((await pendingElevation(db, context))?.operation).toBe(
      'control-plane:release-authority.admit-artifact',
    );
    expect(query.mock.calls).toHaveLength(1);
    expect(
      await pendingElevation(db, { ...context, tenantId: 'tenant-1' }),
    ).toBeNull();
    expect(query.mock.calls).toHaveLength(1);
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([pendingRow(), pendingRow()])
      .mockResolvedValueOnce([
        { ...pendingRow(), purpose: 'SESSION_SENSITIVE' },
      ]);
    expect(await pendingElevation(db, context)).toBeNull();
    expect(await pendingElevation(db, context)).toBeNull();
    expect(await pendingElevation(db, context, true)).toBeNull();
  });
  it('stores and completes only the same session/user binding, with no secret payload', async () => {
    const execute = jest.fn(async () => 1);
    const db = asPrisma({ $executeRaw: execute });
    const binding = prerequisiteBinding(input())!;
    await beginPendingElevation(db, context, binding, FACTOR);
    await completePendingElevation(db, context, binding);
    expect(execute.mock.calls).toHaveLength(2);
    await completePendingElevation(db, context, null);
    expect(execute.mock.calls).toHaveLength(2);
    expect(JSON.stringify(execute.mock.calls)).toContain(context.sessionId);
    expect(JSON.stringify(execute.mock.calls)).toContain(
      binding.evidenceDigest,
    );
    expect(JSON.stringify(execute.mock.calls)).not.toContain('password');
  });
  it('preserves registered HTTP refusals and converts unknown storage failures', () => {
    const forbidden = new ForbiddenException();
    const deny = jest.fn((reason: string): never => {
      throw new Error(reason);
    });
    expect(() => prerequisiteFailure(forbidden, deny)).toThrow(forbidden);
    expect(deny).not.toHaveBeenCalled();
    expect(() =>
      prerequisiteFailure(new Error('store unavailable'), deny),
    ).toThrow('PREREQUISITE_UNAVAILABLE');
  });
});

describe('authenticated prerequisite decisions', () => {
  const env = { ...process.env };
  beforeEach(() => {
    process.env[PRACTICE_STACK_MARKER] = PRACTICE_STACK_MARKER_VALUE;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
  });
  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it('DTO validation and OpenAPI use the exact union of installed-policy binding names', () => {
    const expected = [
      ...new Set([
        ...Object.keys(CONTROL_PLANE_PREREQUISITE_BINDINGS),
        ...Object.entries(CONTROL_PLANE_V4_PREREQUISITE_BINDINGS)
          .filter(([, binding]) => binding[0] !== null)
          .map(([operation]) => operation),
      ]),
    ].sort();
    expect(mfaDto.ELEVATION_BOUND_OPERATIONS.slice().sort()).toEqual(expected);
    const properties = Reflect.getMetadata(
      'swagger/apiModelProperties',
      mfaDto.WebCeremonyElevateDto.prototype,
      'bound_operation',
    );
    expect(properties.enum).toEqual(mfaDto.ELEVATION_BOUND_OPERATIONS);
  });

  it.each([2, 3, 4] as const)(
    'HTTP v%s validates invitation and cohort before policy admission; unknown names remain 400',
    async (version) => {
      const f = await fixture();
      installPolicy(f, version);
      const admit = jest.fn(async (body: mfaDto.WebCeremonyElevateDto) =>
        f.admission.admitRestricted(f.requestContext(body), ELEVATE),
      );
      ValidatedAdmissionController.admit = admit;
      const app = f.module.createNestApplication({ logger: false });
      app.useGlobalPipes(new BrightPathValidationPipe());
      await app.init();
      try {
        const body = {
          ...input(
            'identity.platform_administrator.invitation_issue',
            'PLATFORM_ROLE_GRANT',
          ),
          password: 'test-password-1',
          code: '000000',
        };
        const response = await request(app.getHttpServer())
          .post('/auth/web-session/elevate')
          .send(body);
        expect(response.status).toBe(version === 4 ? 200 : 503);
        expect(admit).toHaveBeenCalledWith(
          expect.objectContaining({ bound_operation: body.bound_operation }),
        );
        if (version === 4) expect(response.body).toEqual({ admitted: true });
        admit.mockClear();
        const cohort = await request(app.getHttpServer())
          .post('/auth/web-session/elevate')
          .send({ ...body, ...input(COHORT_CHANGE_OPERATION) });
        expect(cohort.status).toBe(version === 4 ? 200 : 503);
        expect(admit).toHaveBeenCalledTimes(1);
        if (version === 4) expect(cohort.body).toEqual({ admitted: true });
        admit.mockClear();
        await request(app.getHttpServer())
          .post('/auth/web-session/elevate')
          .send({ ...body, bound_operation: 'unknown.operation' })
          .expect(400);
        expect(admit).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    },
  );

  it.each([2, 3, 4] as const)(
    'INV-SEC-268 production HTTP v%s uses the real admission gate and closed prerequisite table',
    async (version) => {
      process.env.NODE_ENV = 'production';
      const f = await fixture();
      installPolicy(f, version);
      f.authority.boot.execution = buildExecutionRegistry(
        RELEASE_CATALOGUE_ENTRIES,
        discoverReleaseControllers([ElevationCeremonyController]),
        deploymentTargetKey(f.authority.boot.target!),
      );
      const gate = new ReleaseAuthorityGate(
        f.authority.store as ReleaseAuthorityStore,
        f.authority.boot,
        f.admission,
      );
      const ingress = new ReleaseAdmissionGuard(
        new Reflector(),
        undefined,
        undefined,
        gate,
      );
      ValidatedAdmissionController.admit = async (body) => {
        const ctx = f.requestContext(body);
        const admitted = await ingress.canActivate(ctx);
        await gate.completeAdmission(ctx);
        return admitted;
      };
      const app = f.module.createNestApplication({ logger: false });
      app.useGlobalPipes(new BrightPathValidationPipe());
      await app.init();
      try {
        for (const [operation, purpose, allowed] of [
          [
            'identity.platform_administrator.invitation_issue',
            'PLATFORM_ROLE_GRANT',
            version === 4,
          ],
          [COHORT_CHANGE_OPERATION, 'PLATFORM_RELEASE_CONTROL', version === 4],
          [
            'control-plane:platform.tenant.provision',
            'PLATFORM_TENANT_LIFECYCLE',
            true,
          ],
        ] as const) {
          await request(app.getHttpServer())
            .post('/auth/web-session/elevate')
            .send({
              ...input(operation, purpose),
              password: 'test-password-1',
              code: '000000',
            })
            .expect(allowed ? 200 : 503);
        }
        Object.assign(f.session.snapshot, {
          tenantId: 'school-tenant',
          leafSchoolId: 'school-1',
        });
        await request(app.getHttpServer())
          .post('/auth/web-session/elevate')
          .send({
            ...input(COHORT_CHANGE_OPERATION),
            password: 'test-password-1',
            code: '000000',
          })
          .expect(503);
        Object.assign(f.session.snapshot, {
          tenantId: null,
          leafSchoolId: null,
        });
        f.session.access_grants.rows.splice(0);
        await request(app.getHttpServer())
          .post('/auth/web-session/elevate')
          .send({
            ...input(COHORT_CHANGE_OPERATION),
            password: 'test-password-1',
            code: '000000',
          })
          .expect(503);
      } finally {
        await app.close();
      }
    },
  );

  it('v4 admits the invitation-bound operator step-up after provision without a release-owner grant', async () => {
    const f = await fixture();
    installPolicy(f, 4);
    f.session.access_grants.rows.pop();
    f.session.tenants.count.mockResolvedValue(1);
    const body = input(
      'identity.platform_administrator.invitation_issue',
      'PLATFORM_ROLE_GRANT',
    );
    const ctx = f.requestContext(body);
    expect(await f.admission.admitRestricted(ctx, ELEVATE)).toBe(true);
    expect(await f.admission.completeAdmission(ctx)).toBe(true);
    expect(JSON.stringify(f.execute.mock.calls)).toContain(
      body.bound_operation,
    );
    expect(JSON.stringify(f.execute.mock.calls)).toContain(
      body.idempotency_key,
    );
    expect(JSON.stringify(f.execute.mock.calls)).toContain(
      body.evidence_digest,
    );
    expect(await f.db.control_plane_audit_facts.findMany({})).toEqual([
      expect.objectContaining({ outcome_code: 'ADMITTED' }),
      expect.objectContaining({ outcome_code: 'ADMITTED' }),
    ]);
    await f.module.close();
  });

  it.each([2, 3] as const)(
    'v%s refuses invitation-bound elevation before any pending write',
    async (version) => {
      const f = await fixture();
      installPolicy(f, version);
      const body = input(
        'identity.platform_administrator.invitation_issue',
        'PLATFORM_ROLE_GRANT',
      );
      expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
        false,
      );
      await expect(
        f.admission.admitRestricted(f.requestContext(body), ELEVATE),
      ).rejects.toThrow();
      expect(f.execute).not.toHaveBeenCalled();
      await f.module.close();
    },
  );

  it('refuses a pending invitation proof after the installed policy is downgraded', async () => {
    const f = await fixture();
    installPolicy(f, 4);
    f.query.mockResolvedValue([
      {
        ...pendingRow(),
        operation: 'identity.platform_administrator.invitation_issue',
        purpose: 'PLATFORM_ROLE_GRANT',
      },
    ]);
    const ctx = f.requestContext({ factor_ref: FACTOR });
    expect(await f.admission.admit(ctx, CHALLENGE)).toBe(true);
    installPolicy(f, 2);
    expect(await f.admission.admit(ctx, CHALLENGE)).toBe(false);
    expect(f.execute).not.toHaveBeenCalled();
    await f.module.close();
  });

  it('v4 keeps an unbound operator role-grant step-up PROFILE_REQUIRED', async () => {
    const f = await fixture();
    installPolicy(f, 4);
    expect(
      await f.admission.admitRestricted(
        f.requestContext({
          purpose: 'PLATFORM_ROLE_GRANT',
          factor_ref: FACTOR,
        }),
        ELEVATE,
      ),
    ).toBe(false);
    expect(await f.db.control_plane_audit_facts.findMany({})).toEqual([
      expect.objectContaining({ outcome_code: 'PROFILE_REQUIRED' }),
    ]);
    expect(f.execute).not.toHaveBeenCalled();
    await f.module.close();
  });

  it.each([
    { purpose: 'PLATFORM_RELEASE_CONTROL' },
    { purpose: 'PLATFORM_TENANT_LIFECYCLE' },
    { purpose: 'ROLE_GRANT' },
    { idempotency_key: 'idem-0001' },
    { evidence_digest: 'not-a-digest' },
    { bound_operation: 'control-plane:platform.tenant.provision' },
    { bound_operation: COHORT_CHANGE_OPERATION },
    { bound_operation: 'identity.invitation.issue' },
  ])('v4 refuses invitation step-up substitution %j', async (change) => {
    const f = await fixture();
    installPolicy(f, 4);
    const body = {
      ...input(
        'identity.platform_administrator.invitation_issue',
        'PLATFORM_ROLE_GRANT',
      ),
      ...change,
    };
    expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
      false,
    );
    expect(f.execute).not.toHaveBeenCalled();
    await f.module.close();
  });

  it('v4 refuses invitation elevation without its live provision grant or factor', async () => {
    const f = await fixture();
    installPolicy(f, 4);
    const body = input(
      'identity.platform_administrator.invitation_issue',
      'PLATFORM_ROLE_GRANT',
    );
    Object.assign(f.session.elevation.mfa_factor_bindings.rows[0], {
      status: 'REVOKED',
    });
    expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
      false,
    );
    f.session.access_grants.rows.splice(0);
    expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
      false,
    );
    expect(f.execute).not.toHaveBeenCalled();
    await f.module.close();
  });

  it('admits a live tenant-less owner through normal BFF intake, persists binding and rechecks completion', async () => {
    const f = await fixture();
    const ctx = f.requestContext();
    expect(await f.admission.completeAdmission(ctx)).toBe(false);
    expect(await f.admission.admitRestricted(ctx, ELEVATE)).toBe(true);
    expect(f.execute).toHaveBeenCalled();
    expect(await f.admission.completeAdmission(ctx)).toBe(true);
    expect(await f.admission.admitRestricted(ctx, null)).toBe(false);
    expect(
      await f.admission.admitRestricted(ctx, 'backend:POST /unlisted'),
    ).toBe(false);
    expect(
      await f.admission.admitRestricted(
        f.requestContext({ purpose: 'SESSION_SENSITIVE' }),
        ELEVATE,
      ),
    ).toBe(false);
    await f.module.close();
  });
  it('binds MFA to the server pending record and the exact live factor', async () => {
    const f = await fixture();
    expect(
      await f.admission.admitRestricted(
        f.requestContext({ factor_ref: FACTOR }),
        CHALLENGE,
      ),
    ).toBe(true);
    expect(
      await f.admission.admit(
        f.requestContext({ factor_ref: 'wrong-factor' }),
        CHALLENGE,
      ),
    ).toBe(false);
    f.query.mockResolvedValueOnce([]);
    expect(
      await f.admission.admit(
        f.requestContext({ factor_ref: FACTOR }),
        CHALLENGE,
      ),
    ).toBe(false);
    expect(await f.admission.admit(f.requestContext(null), CHALLENGE)).toBe(
      false,
    );
    expect(await f.admission.admit(f.requestContext({}), ELEVATE)).toBe(false);
    await f.module.close();
  });
  it.each([CHALLENGE, 'backend:POST /api/v1/auth/web-session/mfa/verify'])(
    'refuses a different active factor than the pending factor for %s',
    async (operation) => {
      const f = await fixture();
      const otherFactor = '00000000-0000-4000-8000-000000000007';
      f.session.elevation.mfa_factor_bindings.rows.push({
        ...f.session.elevation.mfa_factor_bindings.rows[0],
        id: otherFactor,
      });
      expect(
        await f.admission.admit(
          f.requestContext({ factor_ref: FACTOR }),
          operation,
        ),
      ).toBe(true);
      expect(
        await f.admission.admit(
          f.requestContext({ factor_ref: otherFactor }),
          operation,
        ),
      ).toBe(false);
      expect(await f.db.control_plane_audit_facts.findMany({})).toEqual([
        expect.objectContaining({ outcome_code: 'ADMITTED' }),
        expect.objectContaining({ outcome_code: 'PREREQUISITE_REFUSED' }),
      ]);
      expect(f.execute).not.toHaveBeenCalled();
      await f.module.close();
    },
  );
  it.each([ELEVATE, CHALLENGE])(
    'refuses a factor absent from the live active set for %s',
    async (operation) => {
      const f = await fixture();
      const otherFactor = '00000000-0000-4000-8000-000000000007';
      // Keep an unrelated active factor, and match pending state for MFA:
      // neither an empty set nor the pending-factor check explains refusal.
      f.query.mockResolvedValue([{ ...pendingRow(), factor_ref: otherFactor }]);
      expect(
        await f.admission.admit(
          f.requestContext({ ...input(), factor_ref: otherFactor }),
          operation,
        ),
      ).toBe(false);
      expect(await f.db.control_plane_audit_facts.findMany({})).toEqual([
        expect.objectContaining({ outcome_code: 'PREREQUISITE_REFUSED' }),
      ]);
      expect(f.execute).not.toHaveBeenCalled();
      await f.module.close();
    },
  );
  it('requires a live operator, a live owner, a tenant-less active snapshot and a bound active factor', async () => {
    const f = await fixture();
    Object.assign(f.session.snapshot, { userActive: false });
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    Object.assign(f.session.snapshot, {
      userActive: true,
      leafSchoolId: 'school-1',
    });
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    Object.assign(f.session.snapshot, { leafSchoolId: null });
    Object.assign(f.session.snapshot, { tenantId: 'tenant-1' });
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    Object.assign(f.session.snapshot, { tenantId: null, revoked: true });
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    Object.assign(f.session.snapshot, { revoked: false });
    const owner = f.session.access_grants.rows.pop()!;
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    const operator = f.session.access_grants.rows.pop()!;
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    f.session.access_grants.rows.push(operator, owner);
    Object.assign(f.session.elevation.mfa_factor_bindings.rows[0], {
      status: 'REVOKED',
    });
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    await f.module.close();
  });
  it('uses the provisioning operation grant and its own first-school test', async () => {
    const f = await fixture();
    f.session.access_grants.rows.pop();
    const body = input(
      'control-plane:platform.tenant.provision',
      'PLATFORM_TENANT_LIFECYCLE',
    );
    expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(true);
    f.session.tenants.count.mockResolvedValue(1);
    expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
      false,
    );
    await f.module.close();
  });
  it.each([
    ['release control', input()],
    [
      'provisioning',
      input(
        'control-plane:platform.tenant.provision',
        'PLATFORM_TENANT_LIFECYCLE',
      ),
    ],
  ])(
    'refuses an incomplete live operator read for %s before any pending write',
    async (_purpose, body) => {
      const f = await fixture();
      // Control: the same request is admitted while the read is complete.
      expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
        true,
      );
      f.execute.mockClear();
      // The read still returns live rows, but its page budget ran out: the
      // provisioning check and the owner anchor both still see those rows, so
      // only the explicit completeness check can refuse here.
      const read = roleGrants.platformOperatorAuthorityRead;
      jest
        .spyOn(roleGrants, 'platformOperatorAuthorityRead')
        .mockImplementation(async (client, args) => ({
          ...(await read(client, args)),
          complete: false,
        }));
      expect(await f.admission.admit(f.requestContext(body), ELEVATE)).toBe(
        false,
      );
      expect(f.execute).not.toHaveBeenCalled();
      const facts = await f.db.control_plane_audit_facts.findMany({});
      expect(facts.at(-1)).toEqual(
        expect.objectContaining({ outcome_code: 'PREREQUISITE_REFUSED' }),
      );
      await f.module.close();
    },
  );
  it('audits a failed boot-authority read before propagating it', async () => {
    const f = await fixture();
    jest
      .spyOn(f.authority.store, 'snapshot')
      .mockRejectedValueOnce(new Error('authority store unavailable'));
    await expect(
      f.admission.admitRestricted(f.requestContext(), ELEVATE),
    ).rejects.toThrow('authority store unavailable');
    expect(await f.db.control_plane_audit_facts.findMany({})).toEqual([
      expect.objectContaining({ outcome_code: 'BOOT_AUTHORITY_REFUSED' }),
    ]);
    expect(f.execute).not.toHaveBeenCalled();
    await f.module.close();
  });
  it('rejects missing CSRF and records a refusal even when normal intake throws', async () => {
    const f = await fixture();
    const ctx = f.requestContext();
    delete ctx.switchToHttp().getRequest<{ headers: Record<string, string> }>()
      .headers['x-bp-csrf'];
    await expect(f.admission.admit(ctx, ELEVATE)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await f.module.close();
  });
  it('refuses missing runtimes and failed pending-state reads, persisting the same redacted audit kind', async () => {
    const f = await fixture();
    const lookup = jest.spyOn(f.module.get(ModuleRef), 'get');
    lookup.mockReturnValueOnce(null);
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    lookup.mockReturnValueOnce(null);
    expect(
      await f.admission.acceptsOperation(
        f.requestContext(),
        'backend:POST /api/v1/release-authority/manifests/admit-artifact',
      ),
    ).toBe(false);
    lookup.mockRestore();
    f.query.mockRejectedValueOnce(new Error('pending store unavailable'));
    expect(
      await f.admission.admit(
        f.requestContext({ factor_ref: FACTOR }),
        CHALLENGE,
      ),
    ).toBe(false);
    const facts = await f.db.control_plane_audit_facts.findMany({
      where: { action: 'release.control.prerequisite' },
    });
    expect(facts).toHaveLength(2);
    expect(
      facts.every(
        (fact) =>
          fact.resource_type === 'control_plane_prerequisite' &&
          fact.outcome_code === 'PREREQUISITE_REFUSED',
      ),
    ).toBe(true);
    expect(JSON.stringify(facts)).not.toContain('password');
    await f.module.close();
  });
  it('rechecks a provisional admission and refuses when the live grant is gone', async () => {
    const f = await fixture();
    const ctx = f.requestContext();
    expect(await f.admission.admitRestricted(ctx, ELEVATE)).toBe(true);
    f.session.access_grants.rows.splice(0);
    await expect(f.admission.completeAdmission(ctx)).rejects.toBeInstanceOf(
      HttpException,
    );
    await f.module.close();
  });
  it('does not open a prerequisite under a valid v1 policy, a missing policy or an unreadable runtime', async () => {
    const f = await fixture();
    f.authority.boot.policy_bytes = JSON.stringify({
      ...JSON.parse(f.authority.boot.policy_bytes!),
      schema: f.authority.v1.schema,
      control_plane_operations: f.authority.v1.control_plane_operations,
      runtime: undefined,
    });
    f.authority.boot.anchor_digest = sha256Digest(
      f.authority.boot.policy_bytes,
    );

    expect(
      verifyInstalledBootPolicy(
        f.authority.boot.policy_bytes,
        f.authority.boot.anchor_digest,
        f.authority.boot.observation,
      ).ok,
    ).toBe(true);
    expect(await f.admission.admitRestricted(f.requestContext(), ELEVATE)).toBe(
      false,
    );
    f.authority.boot.policy_bytes = null;
    expect(await f.admission.admit(f.requestContext(), ELEVATE)).toBe(false);
    expect(
      await controlBootAdmission(
        f.authority.boot,
        f.authority.store,
        ELEVATE,
        prerequisiteRoute(ELEVATE)!,
      ),
    ).toBeNull();
    await f.module.close();
  });
  it('requires a completed pending operation and its persisted elevation before a control handler', async () => {
    const f = await fixture();
    const ctx = f.requestContext();
    expect(await f.admission.admit(ctx, ELEVATE)).toBe(true);
    expect(await f.admission.acceptsOperation(ctx, ELEVATE)).toBe(false);
    expect(
      await f.admission.acceptsOperation(
        ctx,
        'backend:POST /api/v1/release-authority/manifests/admit-artifact',
      ),
    ).toBe(false);
    f.session.elevation.session_elevations.rows.push({
      tenant_id: null,
      user_id: f.session.snapshot.subjectId,
      session_id: f.session.elevation.use.sessionId,
      session_generation: 1,
      purpose: 'PLATFORM_RELEASE_CONTROL',
      bound_idempotency_key: sha256Digest('idem-0001'),
      bound_evidence_digest: sha256Digest('evidence-0001'),
    });
    expect(
      await f.admission.acceptsOperation(
        ctx,
        'backend:POST /api/v1/release-authority/manifests/admit-artifact',
      ),
    ).toBe(true);
    expect(
      await f.admission.acceptsOperation(
        ctx,
        'backend:POST /api/v1/release-authority/manifests/admit-profile',
      ),
    ).toBe(false);
    await f.module.close();
  });
});
describe('Amendment 7 installed-policy elevation admission', () => {
  it.each([3, 4])(
    'v%s admits change-cohort elevation iff listed in installed policy',
    async (version) => {
      const f = await fixture();
      const prior = JSON.parse(f.authority.boot.policy_bytes!);
      const policy = {
        ...prior,
        schema: version === 4 ? BOOT_POLICY_V4_SCHEMA : BOOT_POLICY_V3_SCHEMA,
        control_plane_operations:
          version === 4
            ? CONTROL_PLANE_V4_OPERATIONS
            : CONTROL_PLANE_V3_OPERATIONS,
      };
      const ids = new Set([
        ...f.authority.boot.observation!.catalogue_ids,
        ...SCHEDULED_CONTROL_PLANE_JOBS.map((job) => `backend:GET ${job.path}`),
        COHORT_CHANGE_ROUTE_ID,
      ]);
      f.authority.boot.policy_bytes = JSON.stringify(policy);
      f.authority.boot.anchor_digest = sha256Digest(
        f.authority.boot.policy_bytes,
      );
      f.authority.boot.observation = {
        ...f.authority.boot.observation!,
        catalogue_ids: ids,
      };
      f.authority.boot.catalogue = { ...f.authority.boot.catalogue!, ids };
      expect(
        verifyInstalledBootPolicy(
          f.authority.boot.policy_bytes,
          f.authority.boot.anchor_digest,
          f.authority.boot.observation,
        ).ok,
      ).toBe(true);
      expect(
        await f.admission.admit(
          f.requestContext(input(COHORT_CHANGE_OPERATION)),
          ELEVATE,
        ),
      ).toBe(version === 4);
      expect(f.execute.mock.calls).toHaveLength(version === 4 ? 1 : 0);
      if (version === 3)
        await expect(
          f.admission.admitRestricted(
            f.requestContext(input(COHORT_CHANGE_OPERATION)),
            ELEVATE,
          ),
        ).rejects.toThrow();
      await f.module.close();
    },
  );
});
