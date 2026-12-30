import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  VIDEO_OPERATIONS,
  evaluateVideoOperation,
} from '../common/graph-lms-video-provider-policy-helper';
import {
  PROFILE_FACT_SELECT,
  profileRowToFacts,
  toOperationStatus,
  type LmsVideoActor,
  type LmsVideoOperationStatus,
} from './lms-video-provider.helper';

export interface LmsVideoProviderProfileView {
  organization_id: string;
  operations: LmsVideoOperationStatus[];
}

/**
 * FR-001 / US-72.1: the read-only operator/admin profile view.
 *
 * Reads the tenant- and school-scoped evidence rows (Prisma bypasses RLS, so
 * both predicates are explicit), then asks the pure policy helper for one
 * verdict per operation. A missing row means every input is missing. Nothing
 * is enabled unless the signed release profile lists it, and the first-school
 * profile lists none. There is deliberately no enable path in this service.
 */
@Injectable()
export class LmsVideoProviderProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async readProfile(
    actor: LmsVideoActor,
  ): Promise<LmsVideoProviderProfileView> {
    const rows = await this.prisma.lms_video_provider_profiles.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        operation: { in: [...VIDEO_OPERATIONS] },
      },
      select: PROFILE_FACT_SELECT,
      orderBy: { operation: 'asc' },
      // One row per operation is the unique key; the bound is explicit.
      take: VIDEO_OPERATIONS.length,
    });

    const operations = VIDEO_OPERATIONS.map((operation) => {
      const row = rows.find((candidate) => candidate.operation === operation);
      const facts = row ? profileRowToFacts(row) : null;
      return toOperationStatus(
        evaluateVideoOperation(operation, facts),
        facts !== null,
      );
    });

    return { organization_id: actor.organizationId, operations };
  }
}
