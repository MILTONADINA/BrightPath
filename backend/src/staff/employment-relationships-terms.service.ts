import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { hireEffects } from '../common/graph-employment-relationships-policy-helper';
import {
  type EmploymentTx,
  loadLeafStaff,
  loadScopedEmployment,
  mapEmploymentWriteError,
  replayOrRefuse,
  SERIALIZABLE,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import {
  appendEmploymentVersion,
  assertEmploymentTerms,
  employmentPeriod,
  employmentVersionConflict,
  employmentVersionData,
} from './employment-relationships-terms.helper';
import type {
  EmploymentRelationshipsCreateDto,
  EmploymentRelationshipsVersionDto,
} from './dto/employment-relationships.dto';

/**
 * BP-EMPLOYMENT-TERMS-001 / BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001.
 * Creating an employment writes the relationship, version 1 and an audit fact
 * in one serializable transaction and NEVER touches user_roles or sessions.
 * A terms change appends a version (compare-and-set); prior versions are
 * never updated.
 */
@Injectable()
export class EmploymentRelationshipsTermsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentRelationshipsCreateDto,
    actorId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) => this.createIn(tx, tenantId, scope, dto, actorId),
        SERIALIZABLE,
      );
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  async addVersion(
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsVersionDto,
    actorId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) => this.versionIn(tx, tenantId, scope, employmentId, dto, actorId),
        SERIALIZABLE,
      );
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  private async createIn(
    tx: EmploymentTx,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentRelationshipsCreateDto,
    actorId: string,
  ) {
    const replay = await tx.hr_employments.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id, ...requiredOrganizationRecordScopeWhere(scope) },
    });
    if (replay) {
      return replayOrRefuse(
        { employment: replay, access_granted: false },
        replay.staff_id === dto.staff_id &&
          replay.organization_id === dto.organization_id,
      );
    }
    const staff = await loadLeafStaff(tx, tenantId, scope, dto.staff_id, dto.organization_id);
    const period = employmentPeriod(dto.effective_from, dto.effective_to);
    await assertEmploymentTerms(tx, {
      tenantId,
      organizationId: staff.organization_id,
      staffId: staff.id,
      period,
      proof: dto,
      excludeEmploymentId: null,
    });

    const employment = await tx.hr_employments.create({
      data: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        status: 'active',
        effective_from: period.from,
        effective_to: period.to,
        current_version: 1,
        intent_id: dto.intent_id,
        created_by: actorId,
      },
    });
    const version = await tx.hr_employment_versions.create({
      data: employmentVersionData({
        tenantId,
        organizationId: employment.organization_id,
        employmentId: employment.id,
        version: 1,
        priorVersionId: null,
        period,
        dto,
        actorId,
        reason: null,
      }),
    });
    await tx.hr_employments.updateMany({
      where: { id: employment.id, tenant_id: tenantId, organization_id: employment.organization_id },
      data: { current_version_id: version.id },
    });
    await writeEmploymentAudit(tx, {
      tenantId,
      organizationId: employment.organization_id,
      actorId,
      action: 'employment.create',
      resourceType: 'hr_employment',
      resourceId: employment.id,
      changes: { version: 1, proof_class: dto.proof_class },
    });
    // Hiring grants nothing: the role/grant workflow is a separate call.
    return {
      employment: { ...employment, current_version_id: version.id },
      access_granted: hireEffects(null).grantsCreated.length > 0,
    };
  }

  private async versionIn(
    tx: EmploymentTx,
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsVersionDto,
    actorId: string,
  ) {
    const replay = await tx.hr_employment_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id, ...requiredOrganizationRecordScopeWhere(scope) },
    });
    if (replay) {
      return replayOrRefuse(
        replay,
        replay.employment_id === employmentId &&
          replay.version === dto.expected_version + 1,
      );
    }
    const employment = await loadScopedEmployment(tx, tenantId, scope, employmentId);
    if (employment.current_version !== dto.expected_version) {
      throw employmentVersionConflict();
    }
    const period = employmentPeriod(dto.effective_from, dto.effective_to);
    await assertEmploymentTerms(tx, {
      tenantId,
      organizationId: employment.organization_id,
      staffId: employment.staff_id,
      period,
      proof: dto,
      excludeEmploymentId: employment.id,
    });
    const version = await appendEmploymentVersion(tx, {
      tenantId,
      employment,
      period,
      dto,
      actorId,
    });
    await writeEmploymentAudit(tx, {
      tenantId,
      organizationId: employment.organization_id,
      actorId,
      action: 'employment.version',
      resourceType: 'hr_employment',
      resourceId: employment.id,
      changes: { version: version.version, prior_version_id: employment.current_version_id },
    });
    return version;
  }
}
