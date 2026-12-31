import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { Request } from 'express';
import {
  authoritySourceOf,
  type AuthoritySourceEntry,
} from '../../common/capabilities/authority-sources.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import { operatorRefusal } from './authority-source.operator.helper';
import { liveCallerTenant } from './authority-source.profile.helper';
import {
  NoOperatorRoster,
  NoOperatorRosterMark,
  OPERATOR_ROSTER_MARK,
  type OperatorRosterMarkStore,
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
import type { RoleGrantClient } from './role-grant.resolver';

export interface AuthorityQuestion {
  capability: string;
  personId: string;
  /** The tenant of the target, server-derived; never the caller's choice. */
  tenantId?: string;
  schoolId?: string;
  /** Who drafted the item being approved, where the caller knows it. */
  drafterId?: string;
  /** The acting HTTP request; without it no owner step-up is found. */
  request?: Request;
  now?: Date;
  tx?: RoleGrantClient;
  /** A write path, which may record the roster order (FR-056). */
  records?: boolean;
  /** The act withdraws an approval; honoured only where the map allows it. */
  withdraws?: boolean;
}

/** What a research write is doing with the capability (FR-064). */
export interface ResearchAct {
  drafterId?: string;
  withdraws?: true;
}

export type AuthorityDecision =
  { granted: true } | { granted: false; reason: AuthorityRefusal };

/**
 * Feature 30 FR-044..FR-047 and FR-088..FR-091: the one answer for a capability outside the
 * first-school grant list. Nothing is cached, so a revocation is seen at the
 * next check. The only write is the roster mark of a newer roster, through its
 * port and on a write path only (FR-056); a retry changes nothing.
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
    @Optional()
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore = new NoOperatorRosterMark(),
  ) {}

  /** Re-read the exact signed duty and live grant in the effect transaction.
   * The request has already established the roster mark; never advance it here. */
  async operatorAtEffect(
    personId: string,
    capability:
      | 'identity.platform_administrator.invitation_manage'
      | 'saas.suspend'
      | 'saas.trial.start'
      | 'release.manifest.admit'
      | 'release.manifest.transition'
      | 'release.manifest.draft',
    tx: RoleGrantClient = this.prisma,
    previews = false,
  ): Promise<boolean> {
    try {
      const refusal = await operatorRefusal(
        { roster: this.roster, marks: this.marks },
        { personId, capability, tx, now: new Date(), records: false, previews },
      );
      return refusal === null;
    } catch {
      return false;
    }
  }

  async requireOperatorAtEffect(
    tx: RoleGrantClient,
    actor: string,
    duty: Parameters<AuthoritySourceResolver['operatorAtEffect']>[1],
  ): Promise<void> {
    if (!(await this.operatorAtEffect(actor, duty, tx))) {
      throw new StepUpRefusal(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Operator duty not available',
      );
    }
  }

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

  /** Rostered with a live stored grant, for a list an operator screen reads. */
  async holdsAsOperator(
    personId: string,
    capability: string,
    tx: RoleGrantClient = this.prisma,
  ): Promise<boolean> {
    try {
      const refusal = await operatorRefusal(
        { roster: this.roster, marks: this.marks },
        {
          personId,
          capability,
          now: new Date(),
          tx,
          records: false,
        },
      );
      return refusal === null;
    } catch {
      return false;
    }
  }

  /**
   * The path of the grant ports. The tenant is the one the route verified and
   * bound (FR-050); else the caller's own, and only for a capability whose
   * routes bind the target to it (FR-045). No school is known, so a
   * school-named capability is refused.
   */
  async holdsForCaller(
    personId: string,
    capability: string,
    acting: {
      request?: Request;
      tenantId?: string;
      records?: boolean;
      drafterId?: string;
    } = {},
  ): Promise<boolean> {
    const entry = authoritySourceOf(capability);
    const { request, records, drafterId } = acting;
    let tenantId = acting.tenantId;
    if (!tenantId && entry?.routeBindsCallerTenant) {
      tenantId = await this.callerTenant(personId, request);
    }
    const question = {
      capability,
      personId,
      tenantId,
      request,
      records,
      drafterId,
    };
    return (await this.decide(question)).granted;
  }

  /** The signature of the research capability check, bound by its service. */
  async holdsResearchCapability(
    context: { tenantId: string; userId: string },
    capability: string,
    organizationId: string,
    act: ResearchAct = {},
  ): Promise<boolean> {
    const decision = await this.decide({
      capability,
      personId: context.userId,
      tenantId: context.tenantId,
      schoolId: organizationId,
      drafterId: act.drafterId,
      withdraws: act.withdraws,
    });
    return decision.granted;
  }

  /** FR-054: the request's verified tenant, confirmed by the live profile. */
  private async callerTenant(
    personId: string,
    request?: Request,
  ): Promise<string | undefined> {
    const { user } = (request ?? {}) as {
      user?: { tenant_id?: string | null };
    };
    if (!personId || !user?.tenant_id) return undefined;
    try {
      return await liveCallerTenant(this.prisma, personId, user.tenant_id);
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
    const approving = !(q.withdraws === true && entry.withdrawable === true);
    if (approving && entry.approves && q.drafterId === personId)
      return 'DRAFTER_CANNOT_APPROVE';
    if (approving && entry.requiresDrafter && !q.drafterId)
      return 'DRAFTER_UNKNOWN';

    if (entry.holder === 'SCHOOL_NAMED') {
      if (!tenantId) return 'TENANT_NOT_BOUND';
      if (!schoolId) return 'SCHOOL_MISSING';
      const found = await this.nominations.nominationsFor(
        tenantId,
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
        { request: q.request, now },
      );
      return ownerRefusal(record, stepUp, {
        tenantId,
        personId,
        capability,
        now,
      });
    }
    if (entry.scope === 'TENANT' && !tenantId) return 'TENANT_NOT_BOUND';
    return operatorRefusal(
      { roster: this.roster, marks: this.marks },
      {
        personId,
        capability,
        now,
        tx,
        records: entry.writes === true || q.records === true,
      },
    );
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
