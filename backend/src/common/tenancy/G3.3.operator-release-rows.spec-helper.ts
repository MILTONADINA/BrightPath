/**
 * INV-TENANCY-099: rows of the platform operator routes of J201 and of the
 * operator release controls. Each drives the shipped guard or handler; only the
 * grant source and the step-up are bound to a test source at their own ports.
 */
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  OPERATOR,
  STAFF,
  TENANT_A,
  grantStoreFake,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { ManifestTransitionAuthority } from '../../auth/role-grants/manifest-transition-authority';
import { RolesGuard } from '../../auth/roles.guard';
import * as ceremonyContext from '../../auth/web-ceremonies/ceremony-context.helper';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.token';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { ProfileBudgetsService } from '../../cohort-profiles/profile-budgets.service';
import { ProfileClaimsController } from '../../cohort-profiles/profile-claims.controller';
import { ProfileClaimsService } from '../../cohort-profiles/profile-claims.service';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { ProfileLocaleAdmissionService } from '../../cohort-profiles/profile-locale-admission.service';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import { PlatformOperatorActs } from '../../platform/platform-operator-acts';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { SubscriptionPolicyController } from '../../subscriptions/policies/subscription-policy.controller';
import { SubscriptionPolicyService } from '../../subscriptions/policies/subscription-policy.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { CommercialOfferController } from '../../tenancy-lifecycle/commercial-offer.controller';
import { CommercialOfferService } from '../../tenancy-lifecycle/commercial-offer.service';
import { ErrorCode } from '../errors/error-codes';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const DRAFTER = STAFF;
const ID = '3a000000-0000-4000-8000-00000000003a';

interface Actor {
  sub: string;
  tenant_id: string | null;
  actorSub?: string;
}
const OPERATOR_SESSION: Actor = { sub: OPERATOR, tenant_id: null };
const SCHOOL_SESSION: Actor = { sub: STAFF, tenant_id: TENANT_A };
const SUPPORT_SESSION: Actor = { ...OPERATOR_SESSION, actorSub: STAFF };

/** A call into a handler; `ran` is counted by the stubbed domain service. */
interface Call {
  actor: Actor;
  held: boolean;
  stepped: boolean;
}
type Invoke = (call: Call, ran: () => Promise<object>) => Promise<unknown>;

/**
 * Admits the named operator who holds the capability; refuses the operator who
 * does not, a school session, a support session and, for a write, a stale
 * step-up. The service never runs on a refusal.
 */
async function matrix(invoke: Invoke, writes: boolean) {
  const decide = async (change: Partial<Call> = {}) => {
    let ran = 0;
    const answer = await outcome(() =>
      invoke(
        { actor: OPERATOR_SESSION, held: true, stepped: true, ...change },
        () => {
          ran += 1;
          return Promise.resolve({});
        },
      ),
    );
    return `${answer.split(' ')[0]} ran=${ran}`;
  };
  const refused = '403 ran=0';
  const actual: Record<string, string> = {
    positive: await decide(),
    notHeld: await decide({ held: false }),
    schoolSession: await decide({ actor: SCHOOL_SESSION, held: false }),
    supportSession: await decide({ actor: SUPPORT_SESSION }),
  };
  const expected: Record<string, string> = {
    positive: 'ADMIT ran=1',
    notHeld: refused,
    schoolSession: refused,
    supportSession: refused,
  };
  if (writes) {
    actual.staleStepUp = await decide({ stepped: false });
    expected.staleStepUp = refused;
  }
  return { actual, expected };
}

/** The cohort-profile grant source and step-up of one call. */
async function accessFor({ held, stepped }: Call) {
  return fromModule(CohortProfilesAccessService, {}, [
    {
      provide: COHORT_PROFILE_CAPABILITY_GRANTS,
      useValue: {
        platformGranted: (who: string) =>
          Promise.resolve(held && who === OPERATOR),
        tenantGranted: () => Promise.resolve(false),
      },
    },
    {
      provide: COHORT_PROFILE_STEP_UP,
      useValue: { hasFreshElevation: () => Promise.resolve(stepped) },
    },
    {
      provide: OperatorDraftsService,
      useValue: { drafterFor: () => Promise.resolve(DRAFTER) },
    },
  ]);
}

const request = (actor: Actor) => ({ user: { ...actor } }) as never;

export const proveOperatorProfileWrite: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const name = route.handler.name;
  const budget = name === 'recordBudget';
  const locale = name === 'admitLocale';
  const signals = name === 'approve';
  if (budget || locale)
    requireHandler(
      route,
      ProfileEvidenceController,
      'recordBudget',
      'admitLocale',
    );
  else if (signals) requireHandler(route, OpsSignalsController, 'approve');
  else requireHandler(route, ProfileClaimsController, 'check');
  return matrix(async (call, ran) => {
    const access = {
      provide: CohortProfilesAccessService,
      useValue: await accessFor(call),
    };
    const req = request(call.actor);
    const body = {
      intent_id: 'intent-0001',
      evidence: [],
      manifest: '{}',
    } as never;
    if (budget || locale) {
      const controller = await fromModule(ProfileEvidenceController, {}, [
        access,
        { provide: ProfileBudgetsService, useValue: { recordBudget: ran } },
        {
          provide: ProfileLocaleAdmissionService,
          useValue: { admitLocale: ran },
        },
      ]);
      return budget
        ? controller.recordBudget(req, body)
        : controller.admitLocale(req, { locale: 'sw-KE' }, body);
    }
    if (signals) {
      const controller = await fromModule(OpsSignalsController, {}, [
        access,
        { provide: OpsSignalsService, useValue: { approveInventory: ran } },
      ]);
      return controller.approve(req, body);
    }
    const controller = await fromModule(ProfileClaimsController, {}, [
      access,
      { provide: ProfileClaimsService, useValue: { checkClaims: ran } },
    ]);
    return controller.check(req, body);
  }, true);
};

export const proveReleaseManifest: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(
    route,
    CohortProfileReleaseControlController,
    'admit',
    'transition',
    'manifests',
    'cohorts',
  );
  const name = route.handler.name;
  return matrix(
    async (call, ran) => {
      const controller = await fromModule(
        CohortProfileReleaseControlController,
        {},
        [
          {
            provide: CohortProfilesAccessService,
            useValue: await accessFor(call),
          },
          {
            provide: ReleaseManifestAdmissionService,
            useValue: { admit: ran },
          },
          {
            provide: ReleaseManifestTransitionService,
            useValue: { transition: ran },
          },
          {
            provide: ReleaseControlReadService,
            useValue: { manifests: ran, cohorts: ran },
          },
          {
            provide: ManifestTransitionAuthority,
            useValue: await fromModule(
              ManifestTransitionAuthority,
              {
                release_manifests: {
                  findUnique: () =>
                    Promise.resolve({
                      admitted_by: DRAFTER,
                      manifest_digest: 'd',
                    }),
                },
                platform_operator_drafts: {
                  findFirst: () => Promise.resolve(null),
                },
              },
              [
                {
                  provide: AuthoritySourceResolver,
                  useValue: {
                    decide: (q: { personId: string }) =>
                      Promise.resolve({
                        granted: call.held && q.personId === OPERATOR,
                      }),
                  },
                },
              ],
            ),
          },
        ],
      );
      const req = request(call.actor);
      const body = { intent_id: 'intent-0001', manifest: '{}' } as never;
      if (name === 'admit') return controller.admit(req, body);
      if (name === 'transition')
        return controller.transition(req, { id: ID }, body);
      return name === 'manifests'
        ? controller.manifests(req, {})
        : controller.cohorts(req, {});
    },
    name === 'admit' || name === 'transition',
  );
};

export const proveCommercialOffer: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  requireHandler(route, CommercialOfferController, 'list', 'create', 'approve');
  const name = route.handler.name;
  return matrix(async (call, ran) => {
    const authority = await fromModule(TenancyLifecycleAuthority, {}, [
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useValue: {
          isGranted: (who: string) =>
            Promise.resolve(call.held && who === OPERATOR),
        },
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useValue: { hasFreshElevation: () => Promise.resolve(call.stepped) },
      },
    ]);
    const controller = await fromModule(CommercialOfferController, {}, [
      { provide: TenancyLifecycleAuthority, useValue: authority },
      {
        provide: CommercialOfferService,
        useValue: { listForOperator: ran, createDraft: ran, approve: ran },
      },
    ]);
    const req = request(call.actor);
    if (name === 'list') return controller.list({}, req);
    if (name === 'create') return controller.create({} as never, req);
    return controller.approve(ID, {} as never, req);
  }, name !== 'list');
};

export const proveSubscriptionPolicy: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, PlatformOperatorGrantGuard);
  requireHandler(
    route,
    SubscriptionPolicyController,
    'versions',
    'schoolOptions',
    'drafts',
    'draft',
    'publish',
  );
  const name = route.handler.name;
  const db = grantStoreFake();
  seedOperator(db, { effective_from: new Date(0) });
  const guard = await fromModule(PlatformOperatorGrantGuard, db);
  return matrix(
    async (call, ran) => {
      await guard.canActivate(routeContext(route, { user: { ...call.actor } }));
      const step = jest
        .spyOn(ceremonyContext, 'resolveCeremonyContext')
        .mockResolvedValue({ userId: call.actor.sub } as never);
      try {
        const acts = await fromModule(PlatformOperatorActs, db, [
          {
            provide: AuthoritySourceResolver,
            useValue: { holdsForCaller: () => Promise.resolve(call.held) },
          },
          {
            provide: WEB_CEREMONIES_RUNTIME,
            useValue: {
              context: {},
              purposeElevation: {
                isElevated: () => Promise.resolve(call.stepped),
              },
            },
          },
        ]);
        const controller = await fromModule(SubscriptionPolicyController, {}, [
          { provide: PlatformOperatorActs, useValue: acts },
          {
            provide: SubscriptionPolicyService,
            useValue: {
              versions: ran,
              schoolOptions: ran,
              drafts: ran,
              draft: ran,
              publish: ran,
              drafterOf: () => Promise.resolve(DRAFTER),
            },
          },
        ]);
        const req = request(call.actor);
        if (name === 'versions') return await controller.versions({}, req);
        if (name === 'schoolOptions')
          return await controller.schoolOptions({}, req);
        if (name === 'drafts') return await controller.drafts({}, req);
        if (name === 'draft') return await controller.draft({} as never, req);
        return await controller.publish(ID, req);
      } finally {
        step.mockRestore();
      }
    },
    name === 'draft' || name === 'publish',
  );
};
