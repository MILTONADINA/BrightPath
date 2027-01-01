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
import { Injectable } from '@nestjs/common';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import type {
  InstitutionRulesCapability,
  InstitutionRulesCapabilityGrant,
  InstitutionRulesCapabilityGrantSource,
} from '../common/capabilities/institution-model-rules.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/** J160 only: every other institution-rules capability stays refused here. */
export const STORED_RULE_CAPABILITIES: ReadonlySet<string> =
  new Set<InstitutionRulesCapability>([
    'tvet.accreditor_vocabulary.read',
    'tvet.accreditor_vocabulary.version',
    'tvet.regulator_authority.read',
    'tvet.regulator_authority.version',
    'tvet.certification_rule.read',
    'tvet.certification_rule.version',
  ]);

/**
 * Feature 30 FR-072: one grant per school at which the person holds the stored
 * capability, under this session's own second factor. No role label is read.
 */
@Injectable()
export class StoredInstitutionRulesGrants implements InstitutionRulesCapabilityGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async grantsFor(
    tenantId: string,
    actorUserId: string,
    required?: InstitutionRulesCapability,
  ): Promise<readonly InstitutionRulesCapabilityGrant[]> {
    if (!required || !STORED_RULE_CAPABILITIES.has(required)) return [];
    const schools = await schoolsHolding(
      tenantId,
      actorUserId,
      required,
      new Date(),
      this.prisma,
    );
    return schools.map((organization_id) => ({
      capability: required,
      organization_id,
    }));
  }
}
