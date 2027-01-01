/**
 * INV-TENANCY-099: institution creation (feature 62) and the country profile
 * catalogue and school reads (feature 11, P5-44). The real guard, controller
 * and service decide over doubles that honour the where they are sent.
 * merge-receipts/verifier-b0101-institution-setup.json; supervisor ruling
 * 2026-12-23, owner confirms before main.
 */
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import type { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { InstitutionCreateGuard } from '../../organization/organization-institution-create.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { CountryProfilePublishGuard } from '../../settings/country-profiles-publish.guard';
import { CountryProfilesController } from '../../settings/country-profiles.controller';
import { CountryProfilesService } from '../../settings/country-profiles.service';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';

const SUPPORT = { actorSub: 'support-1', impersonationSessionId: 'imp-1' };

function request(user: object = {}, proven = true) {
  const req = {
    user: { sub: PERSON, tenant_id: TENANT, sessionId: SESSION_ID, ...user },
    headers: {},
  };
  attachSnapshot(req, {
    kind: 'request',
    subjectId: PERSON,
    mfa: { sessionProven: proven },
  } as unknown as Parameters<typeof attachSnapshot>[1]);
  return req;
}

export const proveInstitutionCreate: Prover = async (route) => {
  requireGuard(route, InstitutionCreateGuard);
  const decide = (
    at: { granted?: boolean; stepUp?: boolean; user?: object } = {},
  ) => {
    const authority = new TenancyLifecycleAuthority(
      {
        isGranted: (actor, capability) =>
          Promise.resolve(
            at.granted !== false &&
              actor === PERSON &&
              capability === 'school.create',
          ),
      },
      {
        hasFreshElevation: () => Promise.resolve(at.stepUp !== false),
      },
    );
    return outcome(() =>
      new InstitutionCreateGuard(authority).canActivate(
        routeContext(route, request(at.user)),
      ),
    );
  };
  return {
    actual: {
      positive: await decide(),
      noGrant: await decide({ granted: false }),
      noStepUp: await decide({ stepUp: false }),
      impersonated: await decide({ user: SUPPORT }),
    },
    expected: {
      positive: 'ADMIT',
      noGrant: '403 LIFECYCLE.OPERATION.NOT_GRANTED',
      noStepUp: '403 LIFECYCLE.STEP_UP.REQUIRED',
      impersonated: '403',
    },
  };
};

export const proveCountryPublisher: Prover = async (route) => {
  requireGuard(route, CountryProfilePublishGuard);
  const decide = (
    at: { onRoster?: boolean; proven?: boolean; user?: object } = {},
  ) => {
    const sources = {
      decide: ({ personId }: { personId: string }) =>
        Promise.resolve({
          granted: at.onRoster !== false && personId === PERSON,
        }),
    } as unknown as AuthoritySourceResolver;
    return outcome(() =>
      new CountryProfilePublishGuard(sources).canActivate(
        routeContext(route, request(at.user, at.proven !== false)),
      ),
    );
  };
  return {
    actual: {
      positive: await decide(),
      notOnRoster: await decide({ onRoster: false }),
      noSecondFactor: await decide({ proven: false }),
      impersonated: await decide({ user: SUPPORT }),
    },
    expected: {
      positive: 'ADMIT',
      notOnRoster: '403 COUNTRY_PROFILE.CAPABILITY.REQUIRED',
      noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED',
      impersonated: '403',
    },
  };
};

interface Read {
  tenant?: string;
  school?: string;
  user?: object;
  revoked?: boolean;
}

/** Catalogue reads: any signed-in person, unpublished rows for an operator. */
export const proveCountryProfileRead: Prover = async (
  route,
): Promise<RowResult> => {
  requireHandler(
    route,
    CountryProfilesController,
    'list',
    'getVersion',
    'getSelection',
    'validateContact',
    'validateName',
  );
  const name = route.handler.name;
  const school = ['getSelection', 'validateContact'].includes(name);
  const decide = async (at: Read = {}) => {
    const w = grantWorld();
    w.named('settings.country_profile.select', {
      tenant_id: at.tenant ?? TENANT,
    });
    // The person's place at the school ends: every grant there is revoked.
    if (at.revoked) {
      const grants = w.db.access_grants as {
        rows: Parameters<typeof w.revoke>[0][];
      };
      [...grants.rows].forEach((row) => w.revoke(row));
    }
    const asked: unknown[] = [];
    Object.assign(w.db, {
      user_roles: { findMany: () => Promise.resolve([]) },
      country_profile_versions: {
        findMany: ({ where }: { where: unknown }) => {
          asked.push(where);
          return Promise.resolve([]);
        },
        findUnique: () => Promise.resolve({ status: 'PROPOSAL' }),
      },
      tenant_country_profile_selections: {
        findFirst: () => Promise.resolve(null),
      },
    });
    const controller = new CountryProfilesController(
      new CountryProfilesService(
        w.db as unknown as PrismaService,
        {
          decide: () => Promise.resolve({ granted: false }),
        } as unknown as AuthoritySourceResolver,
      ),
    );
    const req = request(at.user);
    req.user.tenant_id = at.tenant ?? TENANT;
    const args = {
      list: [req, {}],
      getVersion: [req, 'KE', 1],
      getSelection: [req, at.school],
      validateContact: [req, { kind: 'phone', value: '1' }, at.school],
      validateName: [req, { value: 'Ama' }],
    }[name];
    return outcome(
      () => Reflect.apply(route.handler, controller, args ?? []),
      () => (name === 'list' ? `ADMIT:${JSON.stringify(asked[0])}` : 'ADMIT'),
    );
  };
  if (!school) {
    // A draft is never shown to a person who is not a catalogue operator.
    const positive =
      name === 'list'
        ? 'ADMIT:{"status":"EVIDENCED"}'
        : name === 'getVersion'
          ? '404 COUNTRY_PROFILE.VERSION.NOT_FOUND'
          : 'ADMIT';
    return {
      actual: {
        positive: await decide(),
        noActor: await decide({ user: { sub: undefined } }),
      },
      expected: { positive, noActor: '401' },
    };
  }
  const admitted =
    name === 'getSelection'
      ? 'ADMIT'
      : '404 COUNTRY_PROFILE.SELECTION.NOT_FOUND';
  return {
    actual: {
      positive: await decide(),
      sibling: await decide({ school: SIBLING }),
      own: await decide({ school: SCHOOL }),
      foreignTenant: await decide({ tenant: OTHER_TENANT, school: SCHOOL }),
      impersonated: await decide({ user: SUPPORT }),
      afterRevocation: await decide({ school: SCHOOL, revoked: true }),
    },
    expected: {
      positive: admitted,
      sibling: '404 COUNTRY_PROFILE.SCOPE.NOT_FOUND',
      own: admitted,
      foreignTenant: '404 COUNTRY_PROFILE.SCOPE.NOT_FOUND',
      impersonated: '403',
      afterRevocation: '404 COUNTRY_PROFILE.SCOPE.NOT_FOUND',
    },
  };
};
