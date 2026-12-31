/**
 * Feature 30 FR-094 (AS-R10-AC2): the menu offers an operator screen only to a
 * person its route would admit, by the guard's own rule: a signed roster entry
 * for that capability and a live stored grant. It records nothing.
 */
import { Inject, Injectable } from '@nestjs/common';
import { authoritySourceOf } from '../common/capabilities/authority-sources.capabilities';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import type { TenancyLifecycleCapability } from '../common/capabilities/tenancy-lifecycle.capabilities';
import { operatorRefusal } from '../auth/role-grants/authority-source.operator.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import { PrismaService } from '../prisma/prisma.service';

type OperatorScreenCapability =
  CohortProfileCapability | TenancyLifecycleCapability;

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
  'ops.signal_inventory.approve': 'ops.signal_inventory.approve',
  // operator release control (J028-J034)
  'release.manifest.read': 'release.manifest.read',
  'release.cohort.read': 'release.cohort.read',
  'release.manifest.draft': 'release.manifest.draft',
  'release.manifest.admit': 'release.manifest.admit',
  'release.manifest.transition': 'release.manifest.transition',
  'saas.catalog.offer_list': 'saas.catalog.manage',
  'saas.catalog.offer_draft': 'saas.catalog.manage',
  'saas.catalog.offer_approve': 'saas.catalog.approve',
  'saas.trial.start': 'saas.trial.start',
  'saas.suspend.apply': 'saas.suspend',
  'saas.suspend.lift': 'saas.suspend',
});

/**
 * The lifecycle acts that change something. Their authority-source entries say
 * nothing about writing (the lifecycle write paths say so per call), and list
 * and draft share one capability, so it is stated per operation.
 */
const LIFECYCLE_WRITE_OPERATIONS: ReadonlySet<string> = new Set([
  'saas.catalog.offer_draft',
  'saas.catalog.offer_approve',
  'saas.trial.start',
  'saas.suspend.apply',
  'saas.suspend.lift',
]);

/** Whether the operation's route records the roster order (FR-056). */
export function operatorScreenWrites(operationId: string): boolean {
  const capability = OPERATOR_SCREEN_CAPABILITIES[operationId];
  return (
    LIFECYCLE_WRITE_OPERATIONS.has(operationId) ||
    authoritySourceOf(capability ?? '')?.writes === true
  );
}

export interface OperatorScreenAdmission {
  wouldAdmit(
    personId: string,
    capability: OperatorScreenCapability,
    writes: boolean,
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
    writes: boolean,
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
          previews: writes,
        },
      );
      return refusal === null;
    } catch {
      return false;
    }
  }
}
