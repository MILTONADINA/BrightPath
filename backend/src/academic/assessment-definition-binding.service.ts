import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  defineAssessment,
  supersedeAssessment,
} from './assessment-definition-binding.helper';
import {
  assertPeriodInTenant,
  assertSchoolInTenant,
  createDefinitionIdentity,
  currentPolicyOrRefuse,
  draftOf,
  findDefinitionIdentity,
  insertDefinitionVersion,
  latestDefinitionVersion,
  latestForPeriod,
  VERSION_SELECT,
} from './assessment-definition-persistence.helper';
import { previewDefinition } from './assessment-definition-preview.helper';
import {
  hasLiveSubjectCohortAssignment,
  keysetPage,
  lockSchoolRow,
  throwIfRefused,
  toDefinitionVersion,
  toDefinitionVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
import type {
  AssessmentDefinitionVersionDto,
  AssessmentListQueryDto,
  AssessmentPreviewDto,
  ChangeAssessmentDto,
  ChangeAssessmentResponseDto,
  DefineAssessmentDto,
  PreviewAssessmentDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 (US-02.2, FR-002, FR-005): an assessment is a versioned definition
 * bound to the school's CURRENT policy version and to a live subject and cohort assignment,
 * checked at commit. Refusals come from the pure binding helper. A change writes version N+1
 * and keeps version N; nothing is updated in place.
 */
@Injectable()
export class AssessmentDefinitionBindingService {
  constructor(private readonly prisma: PrismaService) {}

  async define(
    actorId: string,
    dto: DefineAssessmentDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<AssessmentDefinitionVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      await lockSchoolRow(tx, tenantId, dto.organization_id, scope);
      await assertPeriodInTenant(tx, tenantId, dto.period_id);
      const policy = await currentPolicyOrRefuse(
        tx,
        tenantId,
        dto.organization_id,
      );
      const existing = await latestForPeriod(
        tx,
        tenantId,
        dto.organization_id,
        dto.period_id,
      );
      const hasAssignment = await hasLiveSubjectCohortAssignment(
        tx,
        tenantId,
        actorId,
        dto.cohort_id,
        dto.subject_id,
      );
      const id = randomUUID();
      const created = throwIfRefused(
        defineAssessment(
          draftOf(dto),
          policy,
          { has_live_assignment: hasAssignment, existing },
          id,
        ),
      );
      const identity = await createDefinitionIdentity(
        tx,
        actorId,
        tenantId,
        dto,
        id,
      );
      const row = await insertDefinitionVersion(
        tx,
        actorId,
        tenantId,
        dto.organization_id,
        id,
        created,
      );
      await writeAcademicAudit(
        tx,
        tenantId,
        actorId,
        'ASSESSMENT_DEFINITION_CREATED',
        'assessment_definition',
        id,
        {
          organization_id: dto.organization_id,
          version: row.version,
          policy_version_id: row.policy_version_id,
        },
      );
      return toDefinitionVersionDto(identity, row);
    });
  }

  async change(
    actorId: string,
    id: string,
    dto: ChangeAssessmentDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<ChangeAssessmentResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const identity = await findDefinitionIdentity(tx, tenantId, id, scope);
      await lockSchoolRow(tx, tenantId, identity.organization_id, scope);
      const current = await latestDefinitionVersion(tx, id);
      const policy = await currentPolicyOrRefuse(
        tx,
        tenantId,
        identity.organization_id,
      );
      const hasAssignment = await hasLiveSubjectCohortAssignment(
        tx,
        tenantId,
        actorId,
        dto.cohort_id,
        dto.subject_id,
      );
      const outcome = throwIfRefused(
        supersedeAssessment(
          toDefinitionVersion(identity, current),
          dto.base_version,
          draftOf(dto),
          policy,
          { has_live_assignment: hasAssignment, existing: [] },
          // Grades do not yet bind to definition versions (feature 01), so nothing is in use.
          false,
        ),
      );
      const row = await insertDefinitionVersion(
        tx,
        actorId,
        tenantId,
        identity.organization_id,
        id,
        outcome.next,
      );
      await writeAcademicAudit(
        tx,
        tenantId,
        actorId,
        'ASSESSMENT_DEFINITION_SUPERSEDED',
        'assessment_definition',
        id,
        {
          organization_id: identity.organization_id,
          version: row.version,
          supersedes_version: current.version,
        },
      );
      return {
        ...toDefinitionVersionDto(identity, row),
        in_use: outcome.in_use,
        prior_version_retained: true,
      };
    });
  }

  async list(
    query: AssessmentListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    await assertSchoolInTenant(
      this.prisma,
      tenantId,
      query.organization_id,
      scope,
    );
    const limit = query.limit ?? 25;
    const identities = await this.prisma.assessment_definitions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: query.organization_id,
        period_id: query.period_id,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      select: {
        id: true,
        organization_id: true,
        period_id: true,
        subject_id: true,
        cohort_id: true,
        component_key: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = keysetPage(identities, limit, (row) => row.id);
    const items: AssessmentDefinitionVersionDto[] = [];
    for (const identity of page.items) {
      items.push(
        toDefinitionVersionDto(
          identity,
          await latestDefinitionVersion(this.prisma, identity.id),
        ),
      );
    }
    return { ...page, items };
  }

  async versions(
    id: string,
    query: { limit?: number; cursor?: string },
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const identity = await findDefinitionIdentity(
      this.prisma,
      tenantId,
      id,
      scope,
    );
    const limit = query.limit ?? 25;
    const rows = await this.prisma.assessment_definition_versions.findMany({
      where: {
        definition_id: identity.id,
        tenant_id: tenantId,
        ...(query.cursor ? { version: { gt: Number(query.cursor) } } : {}),
      },
      select: VERSION_SELECT,
      orderBy: { version: 'asc' },
      take: limit + 1,
    });
    const page = keysetPage(rows, limit, (row) => String(row.version));
    return {
      ...page,
      items: page.items.map((row) => toDefinitionVersionDto(identity, row)),
    };
  }

  /** Preview only: nothing is written and the result is never authority. */
  preview(
    id: string,
    dto: PreviewAssessmentDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<AssessmentPreviewDto> {
    return previewDefinition(this.prisma, tenantId, id, dto, scope);
  }
}
