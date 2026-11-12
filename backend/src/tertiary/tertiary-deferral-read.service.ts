import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { deferralVisibility } from './tertiary-progression-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';
import {
  TertiaryDeferralReasonQueryDto,
  TertiaryLearnerStatusQueryDto,
} from './dto/tertiary-progression.dto';

/**
 * Reads of deferral state. Ordinary programme status reveals only the minimal
 * state and interval; the protected reason has its own route and grant, and a
 * read of it is itself audited (a failed access audit refuses the read).
 */
@Injectable()
export class TertiaryDeferralReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async status(
    actor: TertiaryActor,
    learnerRef: string,
    query: TertiaryLearnerStatusQueryDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const latest = await this.prisma.tertiary_deferral_decisions.findFirst({
      where: { learner_ref: learnerRef, ...scopeWhere(ctx) },
      orderBy: { version_no: 'desc' },
      select: {
        kind: true,
        outcome: true,
        effective_from: true,
        effective_to: true,
        consequences: true,
      },
    });
    const deferred =
      latest?.kind === 'DEFERRAL' && latest.outcome === 'APPROVED';
    const day = (d: Date | null | undefined) =>
      d?.toISOString().slice(0, 10) ?? null;
    return deferralVisibility(
      {
        state: deferred ? 'DEFERRED' : 'ACTIVE',
        effective_from: deferred ? day(latest?.effective_from) : null,
        effective_to: deferred ? day(latest?.effective_to) : null,
        reason: null,
        consequences: null,
      },
      { canReadProtected: false },
    );
  }

  async reason(
    actor: TertiaryActor,
    deferralId: string,
    query: TertiaryDeferralReasonQueryDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    const row = await this.prisma.tertiary_deferral_reasons.findFirst({
      where: { deferral_id: deferralId, ...scopeWhere(ctx) },
      select: { deferral_id: true, reason_text: true, evidence_ref: true },
    });
    if (!row) throw tertiaryNotFound('Deferral reason');
    await this.audit.logAwait({
      tenantId: ctx.tenantId,
      userId: ctx.actorId,
      action: 'READ',
      resourceType: 'tertiary_deferral_reason',
      resourceId: deferralId,
      schoolId: ctx.organizationId,
    });
    return row;
  }
}
