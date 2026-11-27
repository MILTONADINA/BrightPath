import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { defineDefinition } from './assessment-definition-define.helper';
import { changeDefinition } from './assessment-definition-change.helper';
import {
  listDefinitions,
  listDefinitionVersions,
} from './assessment-definition-read.helper';
import { previewDefinition } from './assessment-definition-preview.helper';
import type { AssessmentReadActor } from './assessment-read-actor.helper';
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
 * checked at commit. Each write runs under the school row lock and its Idempotency-Key
 * intent (see the define and change helpers). Nothing is updated in place.
 */
@Injectable()
export class AssessmentDefinitionBindingService {
  constructor(private readonly prisma: PrismaService) {}

  define(
    actorId: string,
    dto: DefineAssessmentDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    key: string,
  ): Promise<AssessmentDefinitionVersionDto> {
    return this.prisma.$transaction((tx) =>
      defineDefinition(tx, actorId, dto, scope, tenantId, key),
    );
  }

  change(
    actorId: string,
    id: string,
    dto: ChangeAssessmentDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    key: string,
  ): Promise<ChangeAssessmentResponseDto> {
    return this.prisma.$transaction((tx) =>
      changeDefinition(tx, actorId, id, dto, scope, tenantId, key),
    );
  }

  list(
    query: AssessmentListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    actor: AssessmentReadActor,
  ) {
    return listDefinitions(this.prisma, query, scope, tenantId, actor);
  }

  versions(
    id: string,
    query: { limit?: number; cursor?: string },
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    actor: AssessmentReadActor,
  ) {
    return listDefinitionVersions(
      this.prisma,
      id,
      query,
      scope,
      tenantId,
      actor,
    );
  }

  /** Preview only: nothing is written and the result is never authority. */
  preview(
    id: string,
    dto: PreviewAssessmentDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    actor: AssessmentReadActor,
  ): Promise<AssessmentPreviewDto> {
    return previewDefinition(this.prisma, tenantId, id, dto, scope, actor);
  }
}
