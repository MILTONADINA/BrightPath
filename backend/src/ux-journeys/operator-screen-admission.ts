/**
 * Feature 30 FR-094 (AS-R10-AC2): the menu offers an operator screen only to a
 * person its route would admit, by the guard's own rule: a signed roster entry
 * for that capability and a live stored grant. It records nothing.
 */
import { Inject, Injectable } from '@nestjs/common';
import { authoritySourceOf } from '../common/capabilities/authority-sources.capabilities';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import type { PlatformOperationsCapability } from '../common/capabilities/platform-operations.capabilities';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import { PrismaService } from '../prisma/prisma.service';

/** A roster capability a screen can be offered for. */
export type OperatorScreenCapability =
  | CohortProfileCapability
  | 'ops.webhook_retention.manage'
  | 'ops.job_retention.manage'
  | 'release.cohort_membership.draft'
  | 'release.cohort_membership.publish'
  | 'saas.feature_catalog.draft'
  | 'saas.feature_catalog.publish'
  | 'platform.country_profile.publish'
  | 'saas.trial.start'
  | 'saas.suspend'
  | PlatformOperationsCapability;

/** Each operator screen's operation id and the capability its route asks for. */
export const OPERATOR_SCREEN_CAPABILITIES: Readonly<
  Partial<Record<string, OperatorScreenCapability>>
> = Object.freeze({
  'profile.claims.tenant_read': 'profile.claims.read',
  'profile.claims.check': 'profile.claims.check',
  'profile.budget.record': 'profile.budget.record',
  'profile.locale.evidence_submit': 'profile.locale.submit',
  'profile.locale.admit': 'profile.locale.admit',
  'ops.signal_inventory.draft': 'ops.signal_inventory.draft',
  'ops.webhook_retention.manage': 'ops.webhook_retention.manage',
  'ops.job_retention.manage': 'ops.job_retention.manage',
  'ops.signal_inventory.approve': 'ops.signal_inventory.approve',
  // FR-011: the drafter and the publisher both work on this screen.
  'release.cohort_membership.draft_list': 'release.cohort_membership.draft',
  // Feature 55 AC-J056-4: the platform performance screen.
  'platform.performance.read': 'ops.platform_performance.read',
  // J111: either duty reads the feature catalogue.
  'platform.feature_catalogue.list': 'saas.feature_catalog.draft',
  // P5-44: the country profile catalogue screen.
  'platform.country_profile.publish': 'platform.country_profile.publish',
  // b0101 operator actions: each id asks what its route asks.
  'release.manifest.read': 'release.manifest.read',
  'release.cohort.read': 'release.cohort.read',
  'release.manifest.draft': 'release.manifest.draft',
  'release.manifest.admit': 'release.manifest.admit',
  'release.manifest.transition': 'release.manifest.transition',
  'saas.trial.start': 'saas.trial.start',
  'saas.suspend.apply': 'saas.suspend',
  'saas.suspend.lift': 'saas.suspend',
});

/** A second duty that works on the same screen. */
export const OPERATOR_SCREEN_ALSO: Readonly<
  Partial<Record<string, OperatorScreenCapability>>
> = Object.freeze({
  // FR-011: the publisher works on the screen the drafter drafts on.
  'release.cohort_membership.draft_list': 'release.cohort_membership.publish',
  'platform.feature_catalogue.list': 'saas.feature_catalog.publish',
});

/** J111: this screen's list is judged as its holder's write would be. */
const READ_AS_WRITE: ReadonlySet<string> = new Set([
  // b0101: write-only acts; their authority entries do not say they write.
  'saas.trial.start',
  'saas.suspend',
  'saas.feature_catalog.draft',
  'saas.feature_catalog.publish',
]);

export interface OperatorScreenAdmission {
  wouldAdmit(
    personId: string,
    capability: OperatorScreenCapability,
  ): Promise<boolean>;
}

export const NO_OPERATOR_SCREENS: OperatorScreenAdmission = {
  wouldAdmit: () => Promise.resolve(false),
};

@Injectable()
export class RosterOperatorScreenAdmission implements OperatorScreenAdmission {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore,
  ) {}

  async wouldAdmit(
    personId: string,
    capability: OperatorScreenCapability,
  ): Promise<boolean> {
    try {
      const refusal = await operatorRefusal(
        { roster: this.roster, marks: this.marks },
        {
          personId,
          capability,
          now: new Date(),
          tx: this.prisma,
          records: false,
          previews:
            authoritySourceOf(capability)?.writes === true ||
            READ_AS_WRITE.has(capability),
        },
      );
      return refusal === null;
    } catch {
      return false;
    }
  }
}
