import { Injectable } from '@nestjs/common';
import { schoolsWhereCapabilityHeld } from '../auth/role-grants/school-capability-holding.helper';
import type { LmsAnalyticsRecognitionCapability } from '../common/capabilities/lms-analytics-recognition.capabilities';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsCapabilityGrantSource } from './analytics-capability.guard';

/**
 * The analytics capabilities a stored grant opens today (feature 63 open
 * question 6, PROVISIONAL): the support cue review queue, and the class
 * indicator read that stores the values FR-023 shows. Every other analytics
 * capability stays refused.
 */
const STORED: ReadonlySet<LmsAnalyticsRecognitionCapability> = new Set([
  'analytics.participation.indicators.read',
  'analytics.support_cue.review',
]);

/**
 * Feature 30 FR-072: the schools are answered by the one school-capability
 * reader over the grant store. `userId` is the real signed-in person: the guard
 * refuses impersonation first. No analytics route passes a proven second
 * factor, so a grant that needs one is refused with the reader's step-up.
 */
@Injectable()
export class StoredSupportCueGrantSource extends AnalyticsCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async grantedScope(
    tenantId: string,
    userId: string,
    capability: LmsAnalyticsRecognitionCapability,
  ): Promise<ActorOrganizationScope | null> {
    if (!STORED.has(capability)) return null;
    const organizationIds = await schoolsWhereCapabilityHeld(
      tenantId,
      capability,
      userId,
      new Date(),
      this.prisma,
    );
    return organizationIds.length > 0
      ? { tenantWide: false, organizationIds }
      : null;
  }
}
