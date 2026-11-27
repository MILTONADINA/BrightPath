import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertMayRecordRestoration } from './employment-appeal.rules';
import { type Tx, toRemedyRecord } from './employment-appeal.helper';
import { EmploymentRestorationRemedyReconcileDto } from './dto/employment-restoration-remedy.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

const notFound = () =>
  new DomainException(
    ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
    'Restoration remedy not found',
  );

/**
 * feature-16 FR-014 / US-16.4: reconcile ONE remedy of a restoration. Each of the
 * employment, access, custody and payroll remedies is its own work item and moves once,
 * from pending to reconciled. Reconciling an access remedy never writes user_roles: a
 * revoked grant comes back only through a separate, authorized human grant. Reconciling
 * a payroll remedy records intent only and calls no payroll code. The prior restoration,
 * appeal and transition rows are never edited, and the audit row carries the remedy kind
 * only (no reason, evidence or compensation text, FR-023).
 */
@Injectable()
export class EmploymentRestorationRemedyService {
  constructor(private prisma: PrismaService) {}

  async reconcile(
    restorationId: string,
    remedyId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentRestorationRemedyReconcileDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.reconcileInTransaction(
            tx,
            restorationId,
            remedyId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        SERIALIZABLE,
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This reconciliation intent was already recorded',
        );
      }
      throw error;
    }
  }

  private async reconcileInTransaction(
    tx: Tx,
    restorationId: string,
    remedyId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentRestorationRemedyReconcileDto,
    actorUserId: string,
  ) {
    // Tenant AND school predicates: Prisma bypasses RLS.
    const restoration = await tx.employment_restorations.findFirst({
      where: {
        id: restorationId,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
      select: {
        id: true,
        appeal_id: true,
        staff_id: true,
        organization_id: true,
      },
    });
    if (!restoration) throw notFound();
    const appeal = await tx.employment_appeals.findFirst({
      where: {
        id: restoration.appeal_id,
        tenant_id: tenantId,
        organization_id: restoration.organization_id,
      },
      select: { decided_by: true },
    });
    if (!appeal) throw notFound();
    assertMayRecordRestoration(actorUserId, appeal.decided_by);

    const remedy = await tx.employment_restoration_remedies.findFirst({
      where: {
        id: remedyId,
        tenant_id: tenantId,
        organization_id: restoration.organization_id,
        restoration_id: restoration.id,
      },
    });
    if (!remedy) throw notFound();
    if (remedy.reconcile_intent_id === dto.intent_id) {
      return toRemedyRecord(remedy);
    }
    const reused = await tx.employment_restoration_remedies.findFirst({
      where: { tenant_id: tenantId, reconcile_intent_id: dto.intent_id },
      select: { id: true },
    });
    if (reused || remedy.status !== 'pending') {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        reused
          ? 'This intent id was already used for a different remedy'
          : 'This remedy was already reconciled',
      );
    }

    const reconciledAt = new Date();
    const updated = await tx.employment_restoration_remedies.updateMany({
      where: {
        id: remedy.id,
        tenant_id: tenantId,
        organization_id: restoration.organization_id,
        status: 'pending',
      },
      data: {
        status: 'reconciled',
        reason: dto.reason,
        reconcile_intent_id: dto.intent_id,
        reconciled_by: actorUserId,
        reconciled_at: reconciledAt,
      },
    });
    if (updated.count !== 1) {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        'This remedy was reconciled concurrently',
      );
    }
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'employment.restoration.remedy_reconciled',
        resource_type: 'staff',
        resource_id: restoration.staff_id,
        school_id: restoration.organization_id,
        changes: { remedy_kind: remedy.kind },
        status: 'success',
      },
    });
    return toRemedyRecord({
      ...remedy,
      status: 'reconciled',
      reason: dto.reason,
      reconciled_by: actorUserId,
      reconciled_at: reconciledAt,
    });
  }
}
