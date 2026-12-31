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

export type OperatorScreenCapability =
  CohortProfileCapability | TenancyLifecycleCapability;

/**
 * Each operator screen's operation id and the capability its route asks for. A
 * list means the route admits a person holding any one of them.
 */
export const OPERATOR_SCREEN_CAPABILITIES: Readonly<
  Partial<
    Record<
      string,
      OperatorScreenCapability | readonly OperatorScreenCapability[]
    >
  >
> = Object.freeze({
  // J136: the cancellation policy page reads with either catalogue capability.
  'platform.commercial_policy.cancellation.tenants_read': [
    'saas.catalog.manage',
    'saas.catalog.approve',
  ] as const,
  'profile.claims.tenant_read': 'profile.claims.read',
  'profile.claims.check': 'profile.claims.check',
  'profile.budget.record': 'profile.budget.record',
  'profile.locale.evidence_submit': 'profile.locale.submit',
  'profile.locale.admit': 'profile.locale.admit',
  'ops.signal_inventory.draft': 'ops.signal_inventory.draft',
  'ops.signal_inventory.approve': 'ops.signal_inventory.approve',
});

/**
 * Capabilities whose screen writes although the source map records their order
 * per call, not per capability (the lifecycle write paths).
 */
const WRITE_SCREEN_CAPABILITIES: ReadonlySet<string> = new Set([
  'saas.catalog.manage',
  'saas.catalog.approve',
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
            WRITE_SCREEN_CAPABILITIES.has(capability),
        },
      );
      return refusal === null;
    } catch {
      return false;
    }
  }
}
