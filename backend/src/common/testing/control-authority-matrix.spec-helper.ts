/** INV-AUTHZ-131 / Amendment 4 OD-RUNTIME-4 and point 7.
 * Platform operations have no school scope: caller-named leaves cannot create
 * authority. Exercise the real BFF intake and SupabaseGuard on every binding,
 * then the provisioning guard or live release-owner session source where used.
 * The provider validator and custody load are explicit boundary doubles; grant,
 * factor and elevation delegates evaluate the production predicates.
 */
import {
  HttpException,
  UnauthorizedException,
  type Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { BffSessionAuthenticator } from '../../auth/bff-session-authenticator';
import type { BffSessionMaterial } from '../../auth/bff-session.store';
import { BffRequestIntakeGuard } from '../../auth/bff-request-intake.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import type { LivePrincipal } from '../../auth/web-ceremonies/ceremony-session.helper';
import type { CeremonyContextDeps } from '../../auth/web-ceremonies/ceremony-context.helper';
import { PurposeElevationVerifier } from '../../auth/web-credentials/purpose-elevation.helper';
import { MfaBindingStore } from '../../auth/web-ceremonies/mfa-binding.store';
import { SessionElevationStore } from '../../auth/web-credentials/session-elevation.store';
import {
  OPERATOR,
  TENANT_B,
  SCHOOL_A2,
  grantStoreFake,
  seedOperator,
  seedGrant,
} from '../../auth/role-grants/role-grants.spec-helper';
import { TenantProvisioningStepUpGuard } from '../../domain-persistence/tenant-provisioning-step-up.guard';
import { provisioningElevationFixture } from '../../domain-persistence/tenant-provisioning-elevation.spec-helper';
import type { DomainPersistenceProvisionTenantDto } from '../../domain-persistence/dto/domain-persistence-provision.dto';
import { ReleaseControlOperatorSessionSource } from '../../release-authority/release-authority-operator-session.source';
import { asPrisma } from './prisma-double.spec-helper';
import {
  routeGuards,
  type CompiledRoute,
} from './app-module-routes.spec-helper';

export type ControlGuardKind = 'SESSION' | 'CONTROL' | 'PROVISION';
export function controlGuardKind(id: string): ControlGuardKind | undefined {
  if (id.startsWith('release.authority.')) return 'CONTROL';
  if (id === 'platform.tenant.provision') return 'PROVISION';
  if (
    [
      'auth.bff.web_session_elevate',
      'auth.bff.web_session_mfa_challenge',
      'auth.bff.web_session_mfa_verify',
    ].includes(id)
  )
    return 'SESSION';
  return undefined;
}

const dto: DomainPersistenceProvisionTenantDto = {
  intent_id: '00000000-0000-4000-8000-0000000000ab',
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'Matrix school',
  owner_contact_email: 'owner@matrix.example',
  topology: 'STANDALONE',
  legal_ack: true,
};
const KEY = `sha256:${'a'.repeat(64)}`;
const DIGEST = `sha256:${'b'.repeat(64)}`;

function fixture(kind: ControlGuardKind) {
  const grants = grantStoreFake();
  const operator = seedOperator(grants);
  const owner = seedGrant(grants, {
    tenant_id: null,
    scope_kind: 'PLATFORM',
    organization_id: null,
    principal_id: OPERATOR,
    role: 'platform_release_owner',
  });
  const elevation = provisioningElevationFixture(OPERATOR);
  elevation.issue(dto);
  if (kind === 'CONTROL')
    Object.assign(elevation.session_elevations.rows[0], {
      purpose: 'PLATFORM_RELEASE_CONTROL',
      bound_idempotency_key: KEY,
      bound_evidence_digest: DIGEST,
    });
  const db = asPrisma({
    ...grants,
    ...elevation,
    tenants: { count: () => Promise.resolve(0) },
  });
  const crypto = new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 1),
      encryptionKey: Buffer.alloc(32, 2),
    },
  ]);
  const { handle } = crypto.createHandle();
  const policy = new BffHttpPolicy(
    'https://portal.matrix.example',
    3600,
    crypto,
  );
  let revoked = false;
  let liveTenant: string | null = null;
  let liveUser = OPERATOR;
  const material: BffSessionMaterial = {
    binding: {
      sessionId: elevation.use.sessionId,
      userId: OPERATOR,
      tenantId: null,
      scope: 'identity',
      generation: 1,
    },
    credentials: {
      accessToken: 'provider-fixture',
      refreshToken: 'refresh-fixture',
    },
    idleExpiresAt: new Date(Date.now() + 3600_000),
    absoluteExpiresAt: new Date(Date.now() + 3600_000),
  };
  const store = {
    load: () => {
      if (revoked) throw new UnauthorizedException();
      return Promise.resolve(material);
    },
  };
  const principal = (): LivePrincipal => ({
    sub: liveUser,
    userId: liveUser,
    email: 'operator@matrix.example',
    role: 'authenticated',
    tenant_id: liveTenant,
    tenant_lifecycle: undefined,
    mustChangePassword: false,
    sessionId: elevation.use.sessionId,
    iat: undefined,
    exp: undefined,
    amr: undefined,
    appMetadata: {},
    userMetadata: {},
    actorSub: undefined,
    impersonationSessionId: undefined,
  });
  const authenticator = new BffSessionAuthenticator(store, {
    validateProviderAccessToken: () => Promise.resolve(principal()),
  });
  const intake = new BffRequestIntakeGuard(policy, authenticator);
  const context: CeremonyContextDeps = { policy, store, crypto };
  const provisioning = new TenantProvisioningStepUpGuard(db, {
    context,
    purposeElevation: new PurposeElevationVerifier({
      bindings: new MfaBindingStore(db),
      elevations: new SessionElevationStore(db),
    }),
  });
  return {
    db,
    elevation,
    operator,
    intake,
    provisioning,
    policy,
    handle,
    source: new ReleaseControlOperatorSessionSource(db),
    foreign: () => {
      liveTenant = TENANT_B;
    },
    foreignGrant: () => {
      for (const grant of grants.access_grants.rows) {
        grant.tenant_id = TENANT_B;
        grant.scope_kind = 'SCHOOL';
        grant.organization_id = SCHOOL_A2;
      }
    },
    impersonate: () => {
      liveUser = '00000000-0000-4000-8000-000000000099';
    },
    revoke: (kind: ControlGuardKind) => {
      if (kind === 'SESSION') revoked = true;
      else if (kind === 'CONTROL') owner.status = 'REVOKED';
      else operator.status = 'REVOKED';
    },
  };
}

export async function controlAuthorityMatrix(
  route: CompiledRoute,
  kind: ControlGuardKind,
) {
  expect(routeGuards(route)).toContain(SupabaseGuard);
  if (kind === 'PROVISION')
    expect(routeGuards(route)).toContain(TenantProvisioningStepUpGuard);
  const s = fixture(kind);
  async function decide(
    f: ReturnType<typeof fixture>,
    extra: Record<string, unknown> = {},
  ) {
    const headers = {
      cookie: `__Host-bp_session=${f.handle}`,
      origin: 'https://portal.matrix.example',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'x-bp-csrf': f.policy.csrfToken(f.handle),
    };
    const req = {
      method: route.binding.split(' ')[0],
      headers,
      rawHeaders: Object.entries(headers).flat(),
      body: { ...dto },
      query: {},
      params: {},
      ...extra,
    };
    const ctx = new ExecutionContextHost(
      [req, { set: jest.fn() }],
      route.controller as Type<unknown>,
      route.handler,
    );
    try {
      await f.intake.canActivate(ctx);
      await new SupabaseGuard(new Reflector(), f.db).canActivate(ctx);
      if (kind === 'PROVISION') await f.provisioning.canActivate(ctx);
      if (
        kind === 'CONTROL' &&
        !(await f.source.resolve(f.elevation.use.sessionId))
      )
        return '403';
      return 'ADMIT';
    } catch (error) {
      if (error instanceof HttpException) return String(error.getStatus());
      throw error;
    }
  }
  const positive = await decide(s);
  const sibling = await decide(s, {
    query: { school_id: SCHOOL_A2, organization_id: SCHOOL_A2 },
  });
  const beforeRevocation = await decide(s);
  s.revoke(kind);
  const afterRevocation = await decide(s);
  const foreign = fixture(kind);
  if (kind === 'SESSION') foreign.foreign();
  else foreign.foreignGrant();
  const impersonated = fixture(kind);
  impersonated.impersonate();
  return {
    positive,
    sibling,
    foreignTenant: await decide(foreign),
    impersonated: await decide(impersonated),
    beforeRevocation,
    afterRevocation,
  };
}
