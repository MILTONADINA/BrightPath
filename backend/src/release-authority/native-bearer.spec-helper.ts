/** HTTP envelope fixtures: no business effect, provider credential or live DB. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  Controller,
  RequestMapping,
  RequestMethod,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { APP_ROLES } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  attachAuthorizationSnapshot,
  buildRequestAuthorizationSnapshot,
} from '../auth/authorization-snapshot.helper';
import {
  isSessionRevoked,
  ALL_SESSIONS_REVOKED_TOKEN,
} from '../auth/session-tracking.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

export interface CensusRow {
  binding: string;
  operation: string;
  verdict: string;
}
export const CENSUS: CensusRow[] = (
  JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../test/fixtures/canonical-mount/docs/security/inventories/flutter-release-calls.json',
      ),
      'utf8',
    ),
  ) as { operations: CensusRow[] }
).operations;
export const TENANT = '10000000-0000-4000-8000-00000000000a';
export const SCHOOL = '10000000-0000-4000-8000-00000000000b';
export const OTHER = '10000000-0000-4000-8000-00000000000c';
export const NOW = new Date('2026-06-02T00:00:00Z');
export const SCOPE = {
  kind: 'SCHOOL',
  tenant_id: TENANT,
  leaf_school_id: SCHOOL,
} as const;
export const state = {
  tenant: TENANT,
  leaf: SCHOOL,
  named: [SCHOOL],
  organizations: [SCHOOL],
  session: 'LIVE',
  mfaRequired: false,
  mfaProven: false,
};

export function snapshot(): RequestAuthorizationSnapshot {
  return {
    kind: 'request',
    subjectId: 'actor-1',
    tenantId: state.tenant,
    leafSchoolId: state.leaf,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: state.mfaProven ? 'aal2' : 'aal1',
    revoked: false,
    capabilities: new Set(),
    takenAt: NOW.toISOString(),
    sessionId: 'session-1',
    profile: {
      found: true,
      status: 'active',
      tenantId: state.tenant,
      organizationId: state.leaf,
      mustChangePassword: false,
      updatedAtMs: 0,
    },
    principalTenantId: state.tenant,
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: [],
    mfa: {
      requireMfa: state.mfaRequired,
      sessionProven: state.mfaProven,
      hasVerifiedFactor: state.mfaRequired,
      factor: state.mfaProven
        ? { id: 'factor-1', version: 1, verifiedAtMs: NOW.getTime() }
        : null,
    },
    sessionRevoked: state.session !== 'LIVE',
  };
}

/** Exercise the existing exact-session and earliest-authentication cutoff reader. */
export class NativeFixtureAuth implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    req.user = {
      sub: 'actor-1',
      tenant_id: TENANT,
    };
    const db = Object.assign(
      Object.create(PrismaService.prototype) as PrismaService,
      {
        user_sessions: {
          findMany: () =>
            Promise.resolve(
              state.session === 'LIVE'
                ? []
                : [
                    {
                      session_token:
                        state.session === 'CUTOFF'
                          ? ALL_SESSIONS_REVOKED_TOKEN
                          : 'session-1',
                      is_active: false,
                      ended_at: NOW,
                    },
                  ],
            ),
        },
      },
    );
    const sessionRevoked = await isSessionRevoked(
      db,
      'actor-1',
      'session-1',
      NOW.getTime() / 1000,
      state.tenant,
    );
    const liveSnapshot: RequestAuthorizationSnapshot = {
      ...snapshot(),
      sessionRevoked,
    };
    attachSnapshot(req, liveSnapshot);
    attachAuthorizationSnapshot(
      req,
      buildRequestAuthorizationSnapshot({
        principalId: 'actor-1',
        sessionId: 'session-1',
        tenantId: state.tenant,
        authorizedRoleRows: [
          { role: APP_ROLES.ADMIN, organization_id: SCHOOL },
        ],
        requiredRoles: [APP_ROLES.ADMIN],
        tenantClaim: undefined,
        declaredCrossTenantTarget: false,
        namedOrganizationIds: state.named,
        now: NOW,
      }),
    );
    req.organizationScope = {
      tenantWide: false,
      organizationIds: state.organizations,
    };
    return true;
  }
}

/** Each exact binding is registered independently in Nest (not a wildcard). */
export function fixtureController(binding: string, handled: () => void) {
  const [method, path] = binding.split(' ');
  const methodValue = Object.entries(RequestMethod).find(
    ([name]) => name === method,
  )?.[1];
  if (typeof methodValue !== 'number')
    throw new Error(`Unsupported HTTP method: ${method}`);
  class NativeEnvelopeFixture {
    execute() {
      handled();
      return { marker: 'native-envelope-fixture' };
    }
  }
  Controller()(NativeEnvelopeFixture);
  const descriptor = Object.getOwnPropertyDescriptor(
    NativeEnvelopeFixture.prototype,
    'execute',
  );
  if (!descriptor) throw new Error('fixture handler missing');
  RequestMapping({
    path: path.replace(/^\/api\/v1\//, ''),
    method: methodValue,
  })(NativeEnvelopeFixture.prototype, 'execute', descriptor);
  return NativeEnvelopeFixture;
}

export const HTTP_BINDINGS = [
  ...new Set([
    ...CENSUS.map((row) => row.binding),
    ...RELEASE_CATALOGUE_ENTRIES.map((entry) => entry.binding).filter(
      (binding) => /^[A-Z]+ \//.test(binding),
    ),
  ]),
];
