import { Injectable } from '@nestjs/common';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type {
  InstitutionRulesCapabilityGrant,
  InstitutionRulesCapabilityGrantSource,
  InstitutionRulesGrantRequest,
} from '../common/capabilities/institution-model-rules.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 30 FR-072: the institution-rules port answered by the stored grant
 * reader, one row per school at which the real actor holds the capability. No
 * role label. An impersonated or unnamed request holds nothing.
 */
@Injectable()
export class StoredInstitutionRulesGrants implements InstitutionRulesCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async grantsFor(
    tenantId: string,
    actorUserId: string,
    request?: InstitutionRulesGrantRequest,
  ): Promise<readonly InstitutionRulesCapabilityGrant[]> {
    if (!request || request.impersonated) return [];
    const schools = await schoolsHolding(
      tenantId,
      actorUserId,
      request.required,
      new Date(),
      this.prisma,
      request.secondFactorVerified,
    );
    return schools.map((organization_id) => ({
      capability: request.required,
      organization_id,
    }));
  }
}
