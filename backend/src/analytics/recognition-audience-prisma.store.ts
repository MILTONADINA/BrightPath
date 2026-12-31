import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WITHDRAWN_AUDIENCE } from './analytics-collection-policy-prisma.store';
import {
  callerCursor,
  createdAtCursorArgs,
} from '../common/keyset-pagination.helper';
import {
  AudienceAwardRow,
  RecognitionAudienceScope,
  RecognitionAudienceStore,
} from './recognition-audience.service';

/**
 * Prisma read for the recognition audience view. Every query predicates
 * tenant_id and organization_id (service_role bypasses RLS). An award whose
 * audience history carries the reconciled withdrawal marker is excluded from
 * the view while the award and its history rows stay (FR-010, CTO decision
 * 2026-11-10 on features/feature-63 line 93).
 */
@Injectable()
export class RecognitionAudiencePrismaStore implements RecognitionAudienceStore {
  constructor(private readonly prisma: PrismaService) {}

  async listVisibleAwards(
    scope: RecognitionAudienceScope,
    studentId: string,
    take: number,
    afterAwardId: string | null,
  ): Promise<AudienceAwardRow[]> {
    const awards = await this.prisma.recognition_awards.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        student_id: studentId,
        audience_history: {
          none: { tenant_id: scope.tenantId, audience: WITHDRAWN_AUDIENCE },
        },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...createdAtCursorArgs(afterAwardId ? callerCursor(afterAwardId) : null),
      take,
      select: {
        id: true,
        definition_id: true,
        version_no: true,
        supersedes_id: true,
      },
    });
    if (awards.length === 0) return [];
    const definitionIds = [...new Set(awards.map((a) => a.definition_id))];
    const definitions = await this.prisma.recognition_definitions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: { in: definitionIds },
      },
      take: definitionIds.length,
      select: { id: true, alt_text: true },
    });
    const altText = new Map(definitions.map((d) => [d.id, d.alt_text]));
    return awards.map((a) => ({
      awardId: a.id,
      definitionId: a.definition_id,
      altText: altText.get(a.definition_id) ?? null,
      versionNo: a.version_no,
      supersedesId: a.supersedes_id,
    }));
  }
}
