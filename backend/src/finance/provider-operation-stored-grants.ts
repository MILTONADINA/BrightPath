import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type {
  ProviderOperationGrantQuestion,
  ProviderOperationStoredGrants,
} from '../common/capabilities/provider-money-messages-identity.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 75 grant source over the one school-capability reader (feature 30
 * FR-072): stored named grants only, no role label. Every capability here needs
 * a second factor, so without one the reader refuses with step-up.
 */
@Injectable()
export class StoredProviderOperationGrants implements ProviderOperationStoredGrants {
  constructor(private readonly prisma: PrismaService) {}

  holds(question: ProviderOperationGrantQuestion): Promise<boolean> {
    return holdsCapability(
      question.tenantId,
      question.organizationId,
      question.capability,
      question.userId,
      new Date(),
      this.prisma,
      question.secondFactorVerified,
    );
  }
}
