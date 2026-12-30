import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideLinkage } from '../common/graph-employment-relationships-policy-helper';
import {
  employmentNotFound,
  type EmploymentTx,
  mapEmploymentWriteError,
  replayOrRefuse,
  SERIALIZABLE,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';
import type { EmploymentRelationshipsLinkageDto } from './dto/employment-relationships.dto';

/**
 * BP-EMPLOYMENT-IDENTITY-LINK-001: a person/account/employment link exists only
 * as an explicit proof record with a verifier distinct from the requester.
 * No path here (or anywhere in this feature) creates a link, merge, account,
 * payee or bank destination from matching attributes.
 */
@Injectable()
export class EmploymentRelationshipsLinkageService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentRelationshipsLinkageDto,
    actorId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) => this.recordIn(tx, tenantId, scope, dto, actorId),
        SERIALIZABLE,
      );
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  private async recordIn(
    tx: EmploymentTx,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentRelationshipsLinkageDto,
    actorId: string,
  ) {
    const replay = await tx.hr_linkages.findFirst({
      where: {
        tenant_id: tenantId,
        intent_id: dto.intent_id,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    if (replay) {
      return replayOrRefuse(
        replay,
        replay.kind === dto.kind &&
          replay.left_ref === dto.left_ref &&
          replay.right_ref === dto.right_ref,
      );
    }
    if (!scopeCoversOrganization(scope, dto.organization_id))
      throw employmentNotFound();
    // A tenant-scope link (person-account spanning leaves) needs tenant-wide authority.
    if (dto.scope_kind === 'TENANT' && !scope.tenantWide)
      throw employmentNotFound();

    const decision = decideLinkage({
      proofRef: dto.proof_ref,
      requestedBy: actorId,
      verifiedBy: dto.verified_by,
    });
    if (!decision.ok) {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_LINKAGE_UNVERIFIED,
        'The link needs its own proof and a different verifier',
        { reason: decision.reason },
      );
    }
    await this.assertRefsInScope(tx, tenantId, dto);

    const linkage = await tx.hr_linkages.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        scope_kind: dto.scope_kind,
        kind: dto.kind,
        left_ref: dto.left_ref,
        right_ref: dto.right_ref,
        proof_ref: dto.proof_ref,
        requested_by: actorId,
        verified_by: dto.verified_by,
        intent_id: dto.intent_id,
      },
    });
    await writeEmploymentAudit(tx, {
      tenantId,
      organizationId: dto.organization_id,
      actorId,
      action: `employment.linkage.${dto.kind}`,
      resourceType: 'hr_linkage',
      resourceId: linkage.id,
    });
    return linkage;
  }

  /**
   * Both ends and the verifier must exist inside this tenant (and the leaf for
   * leaf-scoped ends). employment_payee has no payee record in this feature
   * (payroll is absent), so it is refused rather than linked to nothing.
   */
  private async assertRefsInScope(
    tx: EmploymentTx,
    tenantId: string,
    dto: EmploymentRelationshipsLinkageDto,
  ): Promise<void> {
    const verifier = await tx.public_users.findFirst({
      where: { id: dto.verified_by, tenant_id: tenantId },
      select: { id: true },
    });
    if (!verifier) throw employmentNotFound();

    if (dto.kind === 'employment_payee') {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_LINKAGE_UNVERIFIED,
        'Payee links are not available: the payroll family is not enabled',
      );
    }
    const leafWhere =
      dto.scope_kind === 'LEAF' ? { organization_id: dto.organization_id } : {};
    const person = await tx.staff.findFirst({
      where: {
        id: dto.left_ref,
        tenant_id: tenantId,
        deleted_at: null,
        ...leafWhere,
        ...staffTenantRelationWhere(tenantId),
      },
      select: { id: true },
    });
    if (!person) throw employmentNotFound();

    const right =
      dto.kind === 'person_account'
        ? await tx.public_users.findFirst({
            where: { id: dto.right_ref, tenant_id: tenantId },
            select: { id: true },
          })
        : await tx.hr_employments.findFirst({
            where: {
              id: dto.right_ref,
              tenant_id: tenantId,
              organization_id: dto.organization_id,
            },
            select: { id: true },
          });
    if (!right) throw employmentNotFound();
  }
}
