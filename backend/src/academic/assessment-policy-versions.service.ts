import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  loadPolicyVersions,
  POLICY_SELECT,
} from './assessment-policy-persistence.helper';
import { draftOf } from './assessment-policy-persistence.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  publishOrSupersedePolicy,
  type PolicyVersion,
} from './assessment-policy-versions.helper';
import {
  academicNotFound,
  AcademicStructureRefusalException,
  assertSchoolInScope,
  keysetPage,
  lockSchoolRow,
  parseStatusSemantics,
  throwIfRefused,
  toPolicyVersion,
  toPolicyVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
import type {
  AssessmentPolicyListQueryDto,
  AssessmentPolicyVersionDto,
  PublishAssessmentPolicyDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';

type Tx = Prisma.TransactionClient;

/**
 * BP-ASSESSMENT-POLICY-001 (US-02.1, FR-001): publish the first immutable grading policy
 * version of a school, or supersede the current one. Every query predicates tenant and
 * school; the school row lock serialises concurrent publishers. Versions are never edited
 * in place (the database trigger refuses it), and no grade is republished here.
 */
@Injectable()
export class AssessmentPolicyVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    actorId: string,
    dto: PublishAssessmentPolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      await lockSchoolRow(tx, tenantId, dto.organization_id, scope);
      const versions = await loadPolicyVersions(
        tx,
        tenantId,
        dto.organization_id,
      );
      // A current version exists: publishing a second one is a supersession with a base.
      if (versions.some((v) => v.effective_to === null)) {
        throw new AcademicStructureRefusalException('STALE_BASE_VERSION');
      }
      const next = throwIfRefused(
        publishOrSupersedePolicy(versions, draftOf(dto), randomUUID(), null),
      );
      const created = next[next.length - 1];
      const row = await this.insertVersion(
        tx,
        actorId,
        tenantId,
        dto.organization_id,
        created,
        dto,
      );
      await writeAcademicAudit(
        tx,
        tenantId,
        actorId,
        'ASSESSMENT_POLICY_PUBLISHED',
        'assessment_policy_version',
        row.id,
        { organization_id: dto.organization_id, version: created.version },
      );
      return toPolicyVersionDto({
        ...row,
        organization_id: dto.organization_id,
      });
    });
  }

  /** Supersedes the policy version `id` (must be the current one) with a new, effective-dated version. */
  async supersede(
    actorId: string,
    id: string,
    dto: SupersedeAssessmentPolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.assessment_policy_versions.findFirst({
        where: { id, tenant_id: tenantId },
        select: { organization_id: true },
      });
      if (!target) throw academicNotFound();
      await lockSchoolRow(tx, tenantId, target.organization_id, scope);
      if (dto.organization_id !== target.organization_id)
        throw academicNotFound();
      const versions = await loadPolicyVersions(
        tx,
        tenantId,
        target.organization_id,
      );
      const current = versions.find((v) => v.effective_to === null);
      // Only the current version can be superseded; a stale target is a stale base.
      if (!current || current.id !== id) {
        throw new AcademicStructureRefusalException('STALE_BASE_VERSION');
      }
      const next = throwIfRefused(
        publishOrSupersedePolicy(
          versions,
          draftOf(dto),
          randomUUID(),
          dto.base_version,
        ),
      );
      const closed = next.find((v) => v.id === current.id);
      if (!closed?.effective_to)
        throw new AcademicStructureRefusalException('POLICY_STALE');
      await tx.assessment_policy_versions.update({
        where: { id: current.id },
        data: {
          effective_to: new Date(`${closed.effective_to}T00:00:00.000Z`),
        },
      });
      const created = next[next.length - 1];
      const row = await this.insertVersion(
        tx,
        actorId,
        tenantId,
        target.organization_id,
        created,
        dto,
      );
      await writeAcademicAudit(
        tx,
        tenantId,
        actorId,
        'ASSESSMENT_POLICY_SUPERSEDED',
        'assessment_policy_version',
        row.id,
        {
          organization_id: target.organization_id,
          version: created.version,
          superseded_version: current.version,
        },
      );
      return toPolicyVersionDto({
        ...row,
        organization_id: target.organization_id,
      });
    });
  }

  async list(
    query: AssessmentPolicyListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    await this.assertSchoolExists(query.organization_id, tenantId, scope);
    const limit = query.limit ?? 25;
    const rows = await this.prisma.assessment_policy_versions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: query.organization_id,
        ...(query.cursor ? { version: { lt: Number(query.cursor) } } : {}),
      },
      select: POLICY_SELECT,
      orderBy: { version: 'desc' },
      take: limit + 1,
    });
    const page = keysetPage(rows, limit, (row) => String(row.version));
    return { ...page, items: page.items.map((row) => toPolicyVersionDto(row)) };
  }

  async findOne(
    id: string,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<AssessmentPolicyVersionDto> {
    const row = await this.prisma.assessment_policy_versions.findFirst({
      where: { id, tenant_id: tenantId },
      select: POLICY_SELECT,
    });
    if (!row) throw academicNotFound();
    assertSchoolInScope(scope, row.organization_id);
    return toPolicyVersionDto(row);
  }

  private async assertSchoolExists(
    organizationId: string,
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ): Promise<void> {
    const school = await this.prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) throw academicNotFound();
    assertSchoolInScope(scope, organizationId);
  }

  private insertVersion(
    tx: Tx,
    actorId: string,
    tenantId: string,
    organizationId: string,
    created: PolicyVersion,
    dto: PublishAssessmentPolicyDto,
  ) {
    return tx.assessment_policy_versions.create({
      data: {
        id: created.id,
        tenant_id: tenantId,
        organization_id: organizationId,
        version: created.version,
        effective_from: new Date(`${created.effective_from}T00:00:00.000Z`),
        effective_to: null,
        rounding_policy: created.rounding_policy,
        required_total: created.required_total,
        weights: created.weights.map((w) => ({
          component_key: w.component_key,
          weight: String(w.weight),
        })),
        status_semantics: parseStatusSemantics(
          dto.status_semantics ?? {},
        ) as Prisma.InputJsonValue,
        descriptor_profile_key: dto.descriptor_profile_key ?? null,
        created_by: actorId,
      },
      select: POLICY_SELECT,
    });
  }
}
