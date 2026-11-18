import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordViewCachePolicyDto } from './dto/university-exam-view-cache.dto';
import {
  CACHEABLE_VIEW_KEYS,
  buildViewManifest,
} from './university-exam-view-cache.helper';

/**
 * FR-021 cached-view policy and manifest. Policies are append-only per view
 * with expected_version and intent_id replay. The manifest is bound to the
 * caller (principal) and tenant, and every cached view carries an expiry.
 */
@Injectable()
export class UniversityExamViewsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPolicy(
    context: UniversityAuthorizationContext,
    dto: RecordViewCachePolicyDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    if (dto.max_exposure_seconds < dto.max_stale_seconds) {
      throw new BadRequestException(
        'max_exposure_seconds must not be shorter than max_stale_seconds',
      );
    }
    const replay =
      await this.prisma.university_exam_view_cache_policies.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) return this.sameOrConflict(replay, dto);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.university_exam_view_cache_policies.findFirst({
          where: { tenant_id: tenantId, view_key: dto.view_key },
          orderBy: { policy_version: 'desc' },
          select: { policy_version: true },
        });
        const current = latest?.policy_version ?? 0;
        if (current !== dto.expected_version) {
          throw new ConflictException(
            'View cache policy changed; re-read the latest version',
          );
        }
        return tx.university_exam_view_cache_policies.create({
          data: {
            tenant_id: tenantId,
            view_key: dto.view_key,
            policy_version: current + 1,
            cache_enabled: dto.cache_enabled,
            max_stale_seconds: dto.max_stale_seconds,
            max_exposure_seconds: dto.max_exposure_seconds,
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new ConflictException(
          'View cache policy changed; re-read the latest version',
        );
      }
      throw error;
    }
  }

  async manifest(context: UniversityAuthorizationContext, now = new Date()) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const policies =
      await this.prisma.university_exam_view_cache_policies.findMany({
        where: {
          tenant_id: tenantId,
          view_key: { in: [...CACHEABLE_VIEW_KEYS] },
        },
        orderBy: { policy_version: 'desc' },
        distinct: ['view_key'],
        select: {
          view_key: true,
          policy_version: true,
          cache_enabled: true,
          max_stale_seconds: true,
          max_exposure_seconds: true,
        },
        take: CACHEABLE_VIEW_KEYS.length,
      });
    return buildViewManifest(policies, now, userId, tenantId);
  }

  private sameOrConflict(
    existing: {
      view_key: string;
      cache_enabled: boolean;
      max_stale_seconds: number;
      max_exposure_seconds: number;
    },
    dto: RecordViewCachePolicyDto,
  ) {
    if (
      existing.view_key !== dto.view_key ||
      existing.cache_enabled !== dto.cache_enabled ||
      existing.max_stale_seconds !== dto.max_stale_seconds ||
      existing.max_exposure_seconds !== dto.max_exposure_seconds
    ) {
      throw new ConflictException(
        'intent_id was already used for another view cache policy',
      );
    }
    return existing;
  }
}
