import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  PrivacyActor,
  auditPrivacy,
  caseScopeWhere,
  filingOrganization,
  intentConflict,
  isUniqueViolation,
  notFound,
  pageLimit,
  restrictionScopeWhere,
  staleVersion,
} from './privacy-rights-scope.helper';
import {
  PrivacyApplyRestrictionDto,
  PrivacyLiftRestrictionDto,
  PrivacyListRestrictionsQueryDto,
} from './dto/privacy-restriction.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const VIEW = {
  id: true,
  organization_id: true,
  case_id: true,
  subject_ref: true,
  purpose: true,
  data_classes: true,
  exceptions: true,
  effective_from: true,
  lifted_at: true,
  lift_reason: true,
  version: true,
  created_at: true,
} satisfies Prisma.processing_restrictionsSelect;

/**
 * Feature 83 FR-017 / US-83.10: apply, lift and list restrictions or
 * objections by purpose and data class. Safety, legal-hold and reconciliation
 * exceptions are named per operation (least privilege). Lifting restores only
 * the lifted restriction's purpose. The stop boundary itself lives in
 * ProcessingRestrictionBoundaryService.
 */
@Injectable()
export class ProcessingRestrictionService {
  constructor(private readonly prisma: PrismaService) {}

  async apply(actor: PrivacyActor, dto: PrivacyApplyRestrictionDto) {
    const organizationId = filingOrganization(actor, dto.organization_id);
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.case_id) {
          const owned = await tx.rights_cases.findFirst({
            where: { id: dto.case_id, ...caseScopeWhere(actor) },
            select: { id: true },
          });
          if (!owned) throw notFound();
        }
        const row = await tx.processing_restrictions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            case_id: dto.case_id ?? null,
            subject_ref: dto.subject_ref,
            purpose: dto.purpose,
            data_classes: [...new Set(dto.data_classes)],
            exceptions: (dto.exceptions ?? []).map((e) => ({
              kind: e.kind,
              ref: e.ref,
              operation: e.operation,
            })),
            effective_from: dto.effective_from
              ? new Date(dto.effective_from)
              : new Date(),
            intent_id: dto.intent_id,
            created_by: actor.userId,
          },
          select: VIEW,
        });
        await auditPrivacy(
          tx,
          actor,
          'privacy.restriction.applied',
          'processing_restriction',
          row.id,
          {
            purpose: dto.purpose,
            exceptions: (dto.exceptions ?? []).length,
          },
        );
        return row;
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      const prior = await this.prisma.processing_restrictions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        select: VIEW,
      });
      if (
        !prior ||
        prior.subject_ref !== dto.subject_ref ||
        prior.purpose !== dto.purpose
      ) {
        throw intentConflict();
      }
      return prior;
    }
  }

  async lift(actor: PrivacyActor, id: string, dto: PrivacyLiftRestrictionDto) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.processing_restrictions.findFirst({
        where: { id, ...restrictionScopeWhere(actor) },
        select: { id: true, version: true, lifted_at: true },
      });
      if (!row) throw notFound();
      if (row.version !== dto.expected_version) throw staleVersion();
      if (row.lifted_at) {
        throw new DomainException(
          ErrorCode.RIGHTS_RESTRICTION_ALREADY_LIFTED,
          'The restriction is already lifted',
        );
      }
      const now = new Date();
      const res = await tx.processing_restrictions.updateMany({
        where: {
          id,
          tenant_id: actor.tenantId,
          version: row.version,
          lifted_at: null,
        },
        data: {
          lifted_at: now,
          lifted_by: actor.userId,
          lift_reason: dto.reason,
          version: { increment: 1 },
        },
      });
      if (res.count !== 1) throw staleVersion();
      await auditPrivacy(
        tx,
        actor,
        'privacy.restriction.lifted',
        'processing_restriction',
        id,
        {},
      );
      return tx.processing_restrictions.findFirstOrThrow({
        where: { id, tenant_id: actor.tenantId },
        select: VIEW,
      });
    });
  }

  async list(actor: PrivacyActor, query: PrivacyListRestrictionsQueryDto) {
    const limit = pageLimit(query.limit);
    const where: Prisma.processing_restrictionsWhereInput = {
      ...restrictionScopeWhere(actor),
      ...(query.subject_ref ? { subject_ref: query.subject_ref } : {}),
      ...(query.active_only ? { lifted_at: null } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.processing_restrictions.findMany({
        where,
        select: VIEW,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...callerCursorArgs(query.cursor, ['lifted_at']),
      }),
      this.prisma.processing_restrictions.count({ where }),
    ]);
    return toIdCursorPage(rows, limit, total);
  }
}
