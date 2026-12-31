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

/** Each operator screen's operation id and the capability its route asks for. */
type ScreenCapability = CohortProfileCapability | PlatformOperationsCapability;

export const OPERATOR_SCREEN_CAPABILITIES: Readonly<
  Partial<Record<string, ScreenCapability>>
> = Object.freeze({
  'profile.claims.tenant_read': 'profile.claims.read',
  'profile.claims.check': 'profile.claims.check',
  'profile.budget.record': 'profile.budget.record',
  'profile.locale.evidence_submit': 'profile.locale.submit',
  'profile.locale.admit': 'profile.locale.admit',
  'ops.signal_inventory.draft': 'ops.signal_inventory.draft',
  'ops.signal_inventory.approve': 'ops.signal_inventory.approve',
  // Feature 55 AC-J056-4: the platform performance screen.
  'platform.performance.read': 'ops.platform_performance.read',
});

export interface OperatorScreenAdmission {
  wouldAdmit(personId: string, capability: ScreenCapability): Promise<boolean>;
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
    capability: ScreenCapability,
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
          previews: authoritySourceOf(capability)?.writes === true,
        },
      );
      return refusal === null;
    } catch {
      return false;
    }
  }
}
