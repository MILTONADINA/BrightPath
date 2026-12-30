import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { request as expressRequest, type Request } from 'express';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { table } from '../auth/role-grants/role-grants.spec-helper';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import {
  PurposeElevationVerifier,
  type PurposeElevationRuntime,
} from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import type { BffSessionMaterial } from '../auth/bff-session.store';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { provisioningElevationFixture } from './tenant-provisioning-elevation.spec-helper';
import {
  provisioningElevationUse,
  TenantProvisioningStepUpGuard,
} from './tenant-provisioning-step-up.guard';
import { TENANT_PROVISION_OPERATION } from '../release-authority/signed-profile-opens.helper';

const validated = new WeakSet<object>();
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (request: object) => validated.has(request),
}));

const NOW = new Date('2026-12-10T12:00:00.000Z');
const OPERATOR = '00000000-0000-4000-8000-000000000001';
const body: DomainPersistenceProvisionTenantDto = {
  intent_id: '00000000-0000-4000-8000-000000000002',
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'Guard fixture',
  owner_contact_email: 'owner@fixture.example',
  topology: 'STANDALONE',
  legal_ack: true,
};

/** Only transport/custody and Prisma are doubled; all authorization helpers run. */
function fixture() {
  const elevation = provisioningElevationFixture(OPERATOR);
  elevation.issue(body);
  const access_grants = table(
    [
      {
        id: 'operator-grant',
        principal_id: OPERATOR,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        status: 'ACTIVE',
        granted_by: OPERATOR,
        effective_from: new Date(NOW.getTime() - 60_000),
        effective_to: null,
      },
    ],
    [],
  );
  const profiles = table(
    [{ id: OPERATOR, status: 'active', archived_at: null }],
    [],
  );
  const platform_grant_revocations = table([], []);
  const control_plane_audit_facts = table([], []);
  const tenants = { count: jest.fn(() => Promise.resolve(0)) };
  const db = asPrisma({
    ...elevation,
    access_grants,
    profiles,
    platform_grant_revocations,
    control_plane_audit_facts,
    tenants,
  });
  const material: BffSessionMaterial = {
    binding: {
      userId: OPERATOR,
      tenantId: null,
      scope: 'identity',
      sessionId: elevation.use.sessionId,
      generation: 1,
    },
    credentials: {
      accessToken: 'fixture-access',
      refreshToken: 'fixture-refresh',
    },
    idleExpiresAt: new Date(NOW.getTime() + 60_000),
    absoluteExpiresAt: new Date(NOW.getTime() + 60_000),
  };
  const runtime: PurposeElevationRuntime = {
    purposeElevation: new PurposeElevationVerifier({
      bindings: new MfaBindingStore(db),
      elevations: new SessionElevationStore(db),
    }),
    context: {
      policy: { sessionHandle: jest.fn(() => 'fixture-handle') },
      store: { load: jest.fn(() => Promise.resolve(material)) },
      crypto: { digestHandle: jest.fn(() => 'fixture-digest') },
    },
  };
  const request: Request = Object.assign(
    Object.create(expressRequest) as Request,
    {
      body: { ...body },
      user: { sub: OPERATOR, userId: OPERATOR, role: 'platform_operator' },
    },
  );
  validated.add(request);
  const context = new ExecutionContextHost([request]);
  const guard = new TenantProvisioningStepUpGuard(db, runtime);
  return {
    guard,
    context,
    request,
    db,
    runtime,
    material,
    elevation,
    access_grants,
    profiles,
    platform_grant_revocations,
    control_plane_audit_facts,
    tenants,
  };
}

type Fixture = ReturnType<typeof fixture>;

async function refuses(f: Fixture, code = ErrorCode.AUTH_ELEVATION_REQUIRED) {
  await expect(f.guard.canActivate(f.context)).rejects.toMatchObject({ code });
  expect(provisioningElevationUse(f.request)).toBeUndefined();
  expect(f.control_plane_audit_facts.rows).toEqual([
    expect.objectContaining({
      action: 'release.control.ingress',
      resource_type: 'platform.tenant.provision',
      resource_id: null,
      actor_id: null,
      outcome_code: 'REFUSED',
      details: {},
    }),
  ]);
  expect(f.elevation.session_elevations.updateMany).not.toHaveBeenCalled();
}

describe('TenantProvisioningStepUpGuard (INV-SEC-003, ADR-007 amendment 4 point 7)', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  it('admits a live operator with an unconsumed elevation bound to this exact provisioning operation', async () => {
    const f = fixture();
    await expect(f.guard.canActivate(f.context)).resolves.toBe(true);
    expect(provisioningElevationUse(f.request)).toEqual(f.elevation.use);
    expect(f.control_plane_audit_facts.rows).toEqual([
      expect.objectContaining({ actor_id: OPERATOR, outcome_code: 'ADMITTED' }),
    ]);
    expect(f.elevation.session_elevations.rows[0].consumed_at).toBeNull();
    expect(f.elevation.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it('admits recorded recovery only with a fresh matching elevation and a spent matching operation', async () => {
    const f = fixture();
    f.tenants.count.mockResolvedValue(1);
    f.elevation.session_elevations.rows.push({
      ...f.elevation.session_elevations.rows[0],
      consumed_at: NOW,
      revoked_at: NOW,
    });
    await expect(f.guard.canActivate(f.context)).resolves.toBe(true);
    expect(provisioningElevationUse(f.request)).toEqual(f.elevation.use);
    expect(f.elevation.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a missing ceremonies runtime', async () => {
    const f = fixture();
    f.guard = new TenantProvisioningStepUpGuard(f.db);
    await refuses(f);
  });

  it('refuses a request not validated by BFF intake', async () => {
    const f = fixture();
    validated.delete(f.request);
    await refuses(f);
  });

  it('refuses a request without a BFF cookie handle', async () => {
    const f = fixture();
    jest.spyOn(f.runtime.context.policy, 'sessionHandle').mockReturnValue(null);
    await refuses(f);
  });

  it('refuses a handle whose custody digest cannot be resolved', async () => {
    const f = fixture();
    jest
      .spyOn(f.runtime.context.crypto, 'digestHandle')
      .mockImplementation(() => {
        throw new Error('invalid handle');
      });
    await refuses(f);
  });

  it('refuses an unavailable ceremony session', async () => {
    const f = fixture();
    jest
      .spyOn(f.runtime.context.store, 'load')
      .mockRejectedValue(new Error('unavailable'));
    await refuses(f);
  });

  it('refuses a session belonging to a different principal', async () => {
    const f = fixture();
    f.material.binding.userId = 'other-principal';
    await refuses(f);
  });

  it('refuses a tenant-scoped principal even with a matching ceremony session', async () => {
    const f = fixture();
    f.request.user = {
      sub: OPERATOR,
      userId: OPERATOR,
      role: 'platform_operator',
      tenant_id: 'tenant',
    };
    f.material.binding.tenantId = 'tenant';
    await refuses(f);
  });

  it.each([undefined, null, false, 0, 'invalid', []])(
    'refuses a non-object provisioning body: %p',
    async (invalid) => {
      const f = fixture();
      f.request.body = invalid;
      await refuses(f);
    },
  );

  const deniedRows: [string, (f: Fixture) => void, ErrorCode?][] = [
    [
      'no elevation',
      (f) => {
        f.elevation.session_elevations.rows.length = 0;
      },
    ],
    [
      'duplicate live elevations',
      (f) => {
        f.elevation.session_elevations.rows.push({
          ...f.elevation.session_elevations.rows[0],
        });
      },
    ],
    [
      'wrong purpose',
      (f) => {
        f.elevation.session_elevations.rows[0].purpose =
          'PLATFORM_RELEASE_CONTROL';
      },
    ],
    [
      'wrong intent binding',
      (f) => {
        f.request.body = { ...body, intent_id: 'other-intent' };
      },
    ],
    [
      'wrong operation evidence',
      (f) => {
        f.request.body = { ...body, institution_name: 'Another school' };
      },
    ],
    [
      'unbound elevation',
      (f) => {
        Object.assign(f.elevation.session_elevations.rows[0], {
          bound_idempotency_key: null,
          bound_evidence_digest: null,
        });
      },
    ],
    [
      'expired elevation',
      (f) => {
        f.elevation.session_elevations.rows[0].expires_at = NOW;
      },
    ],
    [
      'stale elevation grant',
      (f) => {
        f.elevation.session_elevations.rows[0].granted_at = new Date(
          NOW.getTime() - 900_000,
        );
      },
    ],
    [
      'future elevation grant',
      (f) => {
        f.elevation.session_elevations.rows[0].granted_at = new Date(
          NOW.getTime() + 1,
        );
      },
    ],
    [
      'consumed elevation',
      (f) => {
        f.elevation.session_elevations.rows[0].consumed_at = NOW;
      },
    ],
    [
      'revoked elevation',
      (f) => {
        f.elevation.session_elevations.rows[0].revoked_at = NOW;
      },
    ],
    [
      'another elevation session',
      (f) => {
        f.elevation.session_elevations.rows[0].session_id = 'other-session';
      },
    ],
    [
      'another elevation principal',
      (f) => {
        f.elevation.session_elevations.rows[0].user_id = 'other-principal';
      },
    ],
    [
      'tenant-bound elevation',
      (f) => {
        f.elevation.session_elevations.rows[0].tenant_id = 'tenant';
      },
    ],
    [
      'rotated session generation',
      (f) => {
        f.elevation.bff_sessions.rows[0].generation = 2;
      },
    ],
    [
      'missing session',
      (f) => {
        f.elevation.bff_sessions.rows.length = 0;
      },
    ],
    [
      'inactive session',
      (f) => {
        f.elevation.bff_sessions.rows[0].state = 'REVOKED';
      },
    ],
    [
      'session of another principal',
      (f) => {
        f.elevation.bff_sessions.rows[0].user_id = 'other-principal';
      },
    ],
    [
      'tenant-bound session',
      (f) => {
        f.elevation.bff_sessions.rows[0].tenant_id = 'tenant';
      },
    ],
    [
      'missing session principal',
      (f) => {
        f.elevation.bff_sessions.rows[0].principal = null;
      },
    ],
    [
      'changed principal epoch',
      (f) => {
        f.elevation.bff_sessions.rows[0].principal = { epoch: 2 };
      },
    ],
    [
      'idle-expired session',
      (f) => {
        f.elevation.bff_sessions.rows[0].idle_expires_at = NOW;
      },
    ],
    [
      'absolute-expired session',
      (f) => {
        f.elevation.bff_sessions.rows[0].absolute_expires_at = NOW;
      },
    ],
    [
      'no active factor',
      (f) => {
        f.elevation.mfa_factor_bindings.rows.length = 0;
      },
    ],
    [
      'inactive factor',
      (f) => {
        f.elevation.mfa_factor_bindings.rows[0].status = 'REVOKED';
      },
    ],
    [
      'another factor',
      (f) => {
        f.elevation.mfa_factor_bindings.rows[0].provider_factor_id =
          'other-factor';
      },
    ],
    [
      'replaced factor version',
      (f) => {
        f.elevation.mfa_factor_bindings.rows[0].factor_version = 2;
      },
    ],
    [
      'no operator grant',
      (f) => {
        f.access_grants.rows.length = 0;
      },
      ErrorCode.ACCESS_AUTHORITY_DENIED,
    ],
    [
      'revoked operator grant',
      (f) => {
        f.platform_grant_revocations.rows.push({ grant_id: 'operator-grant' });
      },
      ErrorCode.ACCESS_AUTHORITY_DENIED,
    ],
    [
      'inactive operator profile',
      (f) => {
        f.profiles.rows[0].status = 'suspended';
      },
      ErrorCode.ACCESS_AUTHORITY_DENIED,
    ],
    [
      'existing school without recorded recovery',
      (f) => {
        f.tenants.count.mockResolvedValue(1);
      },
    ],
    [
      'spent recovery for another operation',
      (f) => {
        f.tenants.count.mockResolvedValue(1);
        f.elevation.session_elevations.rows.push({
          ...f.elevation.session_elevations.rows[0],
          bound_evidence_digest: 'other-operation',
          consumed_at: NOW,
          revoked_at: NOW,
        });
      },
    ],
  ];

  it.each(deniedRows.map(([name, change, code]) => ({ name, change, code })))(
    'refuses $name',
    async ({ change, code }) => {
      const f = fixture();
      change(f);
      await refuses(f, code);
    },
  );
});

describe('TenantProvisioningStepUpGuard beyond the first school (INV-AUTHZ-152, ADR-007 amendment 4 point 10)', () => {
  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  /** The same fixture, with the release authority answering the point 10 question. */
  function withAuthority(answer: boolean | Error) {
    const f = fixture();
    f.tenants.count.mockResolvedValue(1);
    const admitsBeyondBaseline = jest.fn(() =>
      answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer),
    );
    f.guard = new TenantProvisioningStepUpGuard(f.db, f.runtime, {
      get: () => ({ admitsBeyondBaseline }),
    });
    return { ...f, admitsBeyondBaseline };
  }

  it('admits a further school when the release authority admits beyond the boot baseline and the step-up is bound to this request', async () => {
    const f = withAuthority(true);
    await expect(f.guard.canActivate(f.context)).resolves.toBe(true);
    expect(f.admitsBeyondBaseline).toHaveBeenCalledWith(
      TENANT_PROVISION_OPERATION,
      f.context,
    );
    expect(provisioningElevationUse(f.request)).toEqual({
      ...f.elevation.use,
      beyondBaseline: true,
    });
    expect(f.control_plane_audit_facts.rows).toEqual([
      expect.objectContaining({ actor_id: OPERATOR, outcome_code: 'ADMITTED' }),
    ]);
    expect(f.elevation.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a further school when the release authority admits only the boot baseline', async () => {
    const f = withAuthority(false);
    await refuses(f);
    expect(f.admitsBeyondBaseline).toHaveBeenCalledTimes(1);
  });

  it('refuses a further school when the release authority cannot answer', async () => {
    await refuses(withAuthority(new Error('authority store down')));
  });

  it('refuses a further school when no release authority is wired', async () => {
    const f = fixture();
    f.tenants.count.mockResolvedValue(1);
    f.guard = new TenantProvisioningStepUpGuard(f.db, f.runtime, {
      get: () => null,
    });
    await refuses(f);
  });

  const stillRequired: [string, (f: Fixture) => void, ErrorCode?][] = [
    [
      'no step-up at all',
      (f) => {
        f.elevation.session_elevations.rows.splice(0);
      },
    ],
    [
      'a step-up bound to a different provisioning request',
      (f) => {
        Object.assign(f.request.body, { institution_name: 'Another school' });
      },
    ],
    [
      'a step-up for a different intent',
      (f) => {
        Object.assign(f.request.body, {
          intent_id: '00000000-0000-4000-8000-0000000000aa',
        });
      },
    ],
    [
      'a step-up already consumed',
      (f) => {
        Object.assign(f.elevation.session_elevations.rows[0], {
          consumed_at: NOW,
          revoked_at: NOW,
        });
      },
    ],
    [
      'a step-up for another purpose',
      (f) => {
        f.elevation.session_elevations.rows[0].purpose =
          'PLATFORM_RELEASE_CONTROL';
      },
    ],
    [
      'a tenant-scoped principal',
      (f) => {
        f.material.binding.tenantId = '00000000-0000-4000-8000-0000000000bb';
      },
    ],
    [
      'a principal without the live operator grant',
      (f) => {
        f.access_grants.rows[0].status = 'REVOKED';
      },
      ErrorCode.ACCESS_AUTHORITY_DENIED,
    ],
  ];

  it.each(
    stillRequired.map(([name, change, code]) => ({ name, change, code })),
  )(
    'being admitted beyond the baseline never replaces the bound step-up: refuses $name',
    async ({ change, code }) => {
      const f = withAuthority(true);
      change(f);
      await refuses(f, code);
    },
  );
});
