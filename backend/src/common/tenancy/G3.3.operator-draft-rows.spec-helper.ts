/**
 * INV-TENANCY-099: rows of the two mounted operator draft routes (feature 30
 * FR-062). The operator write check in the handler decides them: a platform
 * capability of the grant source and then a step-up. The shipped module's grant
 * source admits nobody, so its refusal is proven and the positive path binds a
 * test source to that port only.
 */
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
  DenyAllCohortProfilesCapabilityGrants,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import {
  fromModule,
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const CAPABILITY = {
  submitLocaleEvidence: 'profile.locale.submit',
  draftManifest: 'release.manifest.draft',
  draftSignalInventory: 'ops.signal_inventory.draft',
} as const;

const PLATFORM_OPERATOR: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
};

export const proveOperatorDraft: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(
    route,
    OperatorDraftsController,
    'submitLocaleEvidence',
    'draftManifest',
    'draftSignalInventory',
  );
  const capability = CAPABILITY[route.handler.name as keyof typeof CAPABILITY];
  const held = new Set([`${PRINCIPAL_A1}:${capability}`]);
  const source = {
    platformGranted: (who: string, asked: string) =>
      Promise.resolve(held.has(`${who}:${asked}`)),
    tenantGranted: () => Promise.resolve(true),
  };
  const decide = async (
    extra: Extra = PLATFORM_OPERATOR,
    options: { production?: boolean; stepped?: boolean } = {},
  ) => {
    let stored = 0;
    const access = await fromModule(CohortProfilesAccessService, {}, [
      options.production
        ? {
            provide: COHORT_PROFILE_CAPABILITY_GRANTS,
            useClass: DenyAllCohortProfilesCapabilityGrants,
          }
        : { provide: COHORT_PROFILE_CAPABILITY_GRANTS, useValue: source },
      {
        provide: COHORT_PROFILE_STEP_UP,
        useValue: {
          hasFreshElevation: () => Promise.resolve(options.stepped ?? true),
        },
      },
    ]);
    const controller = await fromModule(OperatorDraftsController, {}, [
      { provide: CohortProfilesAccessService, useValue: access },
      {
        provide: OperatorDraftsService,
        useValue: {
          submit: () => {
            stored += 1;
            return Promise.resolve({});
          },
        },
      },
    ]);
    const req = sessionRequest(route, extra) as never;
    const body = { intent_id: 'intent-0001', manifest: '{}' } as never;
    const answer = await outcome(() =>
      route.handler.name === 'submitLocaleEvidence'
        ? controller.submitLocaleEvidence(req, { locale: 'sw-KE' }, body)
        : route.handler.name === 'draftSignalInventory'
          ? controller.draftSignalInventory(req, body)
          : controller.draftManifest(req, body),
    );
    return `${answer} stored=${stored}`;
  };
  const actual: Record<string, string> = {
    productionSource: await decide(PLATFORM_OPERATOR, { production: true }),
    positive: await decide(),
    // A school principal holds no platform capability of the source.
    anotherPrincipal: await decide({
      user: { sub: ADMIN_A, tenant_id: TENANT_A },
    }),
    impersonated: await decide(IMPERSONATED),
    withoutStepUp: await decide(PLATFORM_OPERATOR, { stepped: false }),
    beforeRevocation: await decide(),
  };
  held.clear();
  actual.afterRevocation = await decide();
  const refused = `403 ${ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED} stored=0`;
  return {
    actual,
    expected: {
      productionSource: refused,
      positive: 'ADMIT stored=1',
      anotherPrincipal: refused,
      impersonated: '403 stored=0',
      withoutStepUp: `403 ${ErrorCode.LIFECYCLE_STEP_UP_REQUIRED} stored=0`,
      beforeRevocation: 'ADMIT stored=1',
      afterRevocation: refused,
    },
  };
};
