import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { ProfileBudgetsService } from '../../cohort-profiles/profile-budgets.service';
import { ProfileClaimsController } from '../../cohort-profiles/profile-claims.controller';
import { ProfileClaimsService } from '../../cohort-profiles/profile-claims.service';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { ProfileLocaleAdmissionService } from '../../cohort-profiles/profile-locale-admission.service';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { verifyOperatorRoster } from '../../auth/role-grants/authority-operator-roster.helper';
import { ManifestTransitionAuthority } from '../../auth/role-grants/manifest-transition-authority';
import { RoleGrantCohortProfilesGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import {
  grantStoreFake,
  OPERATOR,
  seedOperator,
  table,
  TENANT_A,
} from '../../auth/role-grants/role-grants.spec-helper';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  admission,
  RESOURCE,
  scenarios,
} from './G3.3.admission-http.spec-helper';
import type { Prover } from './G3.3.row-kit.spec-helper';

const routes = [
  [ProfileClaimsController, 'check', 'profile.claims.check', 'checkClaims'],
  [
    ProfileEvidenceController,
    'recordBudget',
    'profile.budget.record',
    'recordBudget',
  ],
  [
    ProfileEvidenceController,
    'admitLocale',
    'profile.locale.admit',
    'admitLocale',
  ],
  [
    OperatorDraftsController,
    'draftSignalInventory',
    'ops.signal_inventory.draft',
    'submit',
  ],
  [
    OpsSignalsController,
    'approve',
    'ops.signal_inventory.approve',
    'approveInventory',
  ],
  [
    CohortProfileReleaseControlController,
    'admit',
    'release.manifest.admit',
    'admit',
  ],
  [
    CohortProfileReleaseControlController,
    'transition',
    'release.manifest.transition',
    'transition',
  ],
  [
    CohortProfileReleaseControlController,
    'manifests',
    'release.manifest.read',
    'manifests',
  ],
  [
    CohortProfileReleaseControlController,
    'cohorts',
    'release.cohort.read',
    'cohorts',
  ],
] as const;

/** A signed roster is necessary but never substitutes for the live grant. */
export const proveRoster: Prover = async (route) => {
  const match = routes.find(
    ([controller, name]) =>
      route.controller === controller && route.handler.name === name,
  );
  if (!match) throw new Error(route.binding);
  const [controller, , capability, effect] = match;
  const issuedAt = new Date(Date.now() - 60000);
  const expiresAt = new Date(Date.now() + 3600000);
  const roster = rosterFixture({
    personId: OPERATOR,
    capabilities: [capability],
    issuedAt,
    expiresAt,
    entry: {
      effective_from: issuedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    },
  }).current();
  const verified = verifyOperatorRoster(roster, new Date());
  if (!verified) throw new Error(`Invalid roster: ${capability}`);
  const marks = memoryRosterMark();
  return scenarios(async (attempt) => {
    const db = grantStoreFake();
    const profile = {
      id: OPERATOR,
      tenant_id: attempt === 'foreign' ? TENANT_A : null,
      status: 'active',
      archived_at: null,
    };
    db.profiles.rows.push(profile);
    if (attempt !== 'noGrant') {
      const grant = seedOperator(db, { effective_from: issuedAt });
      if (attempt === 'afterRevocation')
        db.platform_grant_revocations.rows.push({ grant_id: grant.id });
    }
    const prisma = asPrisma({
      ...db,
      release_manifests: table(
        [{ id: RESOURCE, admitted_by: RESOURCE, manifest_digest: 'digest-1' }],
        [],
      ),
      platform_operator_drafts: table([], []),
    });
    await marks.raise(verified, prisma);
    const resolver = new AuthoritySourceResolver(
      prisma,
      undefined,
      undefined,
      undefined,
      { current: () => Promise.resolve(roster) },
      marks,
    );
    const reached = jest.fn(() => Promise.resolve({}));
    const services = [
      ProfileClaimsService,
      ProfileBudgetsService,
      ProfileLocaleAdmissionService,
      OperatorDraftsService,
      OpsSignalsService,
      ReleaseManifestAdmissionService,
      ReleaseManifestTransitionService,
      ReleaseControlReadService,
    ];
    return admission(route, attempt, {
      controller,
      prisma,
      principal: OPERATOR,
      tenant: profile.tenant_id,
      reached,
      providers: [
        CohortProfilesAccessService,
        ManifestTransitionAuthority,
        RoleGrantResolver,
        { provide: AuthoritySourceResolver, useValue: resolver },
        {
          provide: COHORT_PROFILE_CAPABILITY_GRANTS,
          useClass: RoleGrantCohortProfilesGrants,
        },
        {
          provide: COHORT_PROFILE_STEP_UP,
          useValue: { hasFreshElevation: () => Promise.resolve(true) },
        },
        ...services.map((provide) => ({
          provide,
          useValue: {
            [effect]: reached,
            drafterFor: () => Promise.resolve(RESOURCE),
          },
        })),
      ],
    });
  });
};
