import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  authoritySourceOf,
  type AuthoritySourceEntry,
} from '../../common/capabilities/authority-sources.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import { operatorRosterRefusal } from './authority-operator-roster.helper';
import {
  NoOperatorRoster,
  NoSchoolNominations,
  NoTenantOwnerRecords,
  NoTenantOwnerStepUp,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterSource,
  SCHOOL_NOMINATION_SOURCE,
  type SchoolNominationSource,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
  type TenantOwnerRecordSource,
  type TenantOwnerStepUpSource,
} from './authority-source.ports';
import {
  type AuthorityRefusal,
  nominationRefusal,
  ownerRefusal,
} from './authority-source.rules.helper';
import {
  isLiveOperatorProfile,
  type RoleGrantClient,
} from './role-grant.resolver';

export interface AuthorityQuestion {
  capability: string;
  personId: string;
  /** The tenant of the target, server-derived; never the caller's choice. */
  tenantId?: string;
  schoolId?: string;
  /** Who drafted the item being approved, where the caller knows it. */
  drafterId?: string;
  now?: Date;
  tx?: RoleGrantClient;
}

export type AuthorityDecision =
  { granted: true } | { granted: false; reason: AuthorityRefusal };

/**
 * Feature 30 FR-040..FR-047: the one answer for a capability outside the
 * first-school grant list. Read-only: nothing is cached or written, so a
 * revocation is seen at the next check and a retry changes nothing.
 */
@Injectable()
export class AuthoritySourceResolver {
  private readonly logger = new Logger(AuthoritySourceResolver.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(SCHOOL_NOMINATION_SOURCE)
    private readonly nominations: SchoolNominationSource = new NoSchoolNominations(),
    @Optional()
    @Inject(TENANT_OWNER_RECORD_SOURCE)
    private readonly owners: TenantOwnerRecordSource = new NoTenantOwnerRecords(),
    @Optional()
    @Inject(TENANT_OWNER_STEP_UP_SOURCE)
    private readonly stepUps: TenantOwnerStepUpSource = new NoTenantOwnerStepUp(),
    @Optional()
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource = new NoOperatorRoster(),
  ) {}

  async decide(q: AuthorityQuestion): Promise<AuthorityDecision> {
    const entry = authoritySourceOf(q.capability);
    if (!entry) return this.refuse('unmapped', 'CAPABILITY_NOT_MAPPED');
    let reason: AuthorityRefusal | null;
    try {
      reason = await this.refusalFor(entry, q);
    } catch {
      reason = 'SOURCE_UNAVAILABLE';
    }
    return reason ? this.refuse(q.capability, reason) : { granted: true };
  }

  /**
   * The path of a grant port that carries only the person. The tenant is the
   * caller's own, and only for a capability whose routes bind the target to it
   * (FR-045). No school is known, so a school-named capability is refused.
   */
  async holdsForCaller(personId: string, capability: string): Promise<boolean> {
    const entry = authoritySourceOf(capability);
    let tenantId: string | undefined;
    if (entry?.routeBindsCallerTenant) {
      tenantId = await this.callerTenant(personId);
    }
    return (await this.decide({ capability, personId, tenantId })).granted;
  }

  /** The signature of the research capability check, bound by its service. */
  async holdsResearchCapability(
    context: { tenantId: string; userId: string },
    capability: string,
    organizationId: string,
  ): Promise<boolean> {
    const decision = await this.decide({
      capability,
      personId: context.userId,
      tenantId: context.tenantId,
      schoolId: organizationId,
    });
    return decision.granted;
  }

  private async callerTenant(personId: string): Promise<string | undefined> {
    if (!personId) return undefined;
    try {
      const [profile] = await this.prisma.profiles.findMany({
        where: { id: { in: [personId] } },
        select: { tenant_id: true, status: true, archived_at: true },
        take: 1,
      });
      if (!isLiveOperatorProfile(profile)) return undefined;
      return profile.tenant_id ?? undefined;
    } catch {
      return undefined;
    }
  }

  private async refusalFor(
    entry: AuthoritySourceEntry,
    q: AuthorityQuestion,
  ): Promise<AuthorityRefusal | null> {
    const { capability, personId, tenantId, schoolId } = q;
    const now = q.now ?? new Date();
    const tx = q.tx ?? this.prisma;
    if (!personId) return 'PERSON_MISSING';
    if (entry.approves && q.drafterId === personId)
      return 'DRAFTER_CANNOT_APPROVE';
    if (entry.scope !== 'PLATFORM' && !tenantId) return 'TENANT_NOT_BOUND';

    if (entry.holder === 'SCHOOL_NAMED') {
      if (!schoolId || !tenantId) return 'SCHOOL_MISSING';
      const found = await this.nominations.nominationsFor(
        schoolId,
        capability,
        personId,
        tx,
      );
      return nominationRefusal(found, {
        tenantId,
        schoolId,
        family: capability,
        personId,
        now,
      });
    }
    if (entry.holder === 'TENANT_OWNER') {
      if (!tenantId) return 'TENANT_NOT_BOUND';
      const record = await this.owners.ownerOf(tenantId, tx);
      const stepUp = await this.stepUps.latestStepUp(
        personId,
        tenantId,
        capability,
        tx,
      );
      return ownerRefusal(record, stepUp, {
        tenantId,
        personId,
        capability,
        now,
      });
    }
    const refusal = operatorRosterRefusal(
      await this.roster.current(tx),
      personId,
      capability,
      now,
    );
    if (refusal) return refusal;
    const [profile] = await tx.profiles.findMany({
      where: { id: { in: [personId] } },
      select: { status: true, archived_at: true },
      take: 1,
    });
    return isLiveOperatorProfile(profile) ? null : 'PROFILE_NOT_LIVE';
  }

  /** FR-047: closed words only; no person, tenant, school or payload. */
  private refuse(
    capability: string,
    reason: AuthorityRefusal,
  ): AuthorityDecision {
    this.logger.warn(
      `authority_source_denied_total{capability=${capability},reason=${reason}}`,
    );
    return { granted: false, reason };
  }
}
