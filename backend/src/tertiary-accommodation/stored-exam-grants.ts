import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { schoolsWhereCapabilityHeld } from '../auth/role-grants/school-capability-holding.helper';
import {
  activeLeafSchools,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  EXAM_READ,
  EXAM_APPROVE,
  HOUSING_APPROVE,
  HOUSING_DRAFT,
  HOUSING_READ,
  type TertiaryAccommodationCapability,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAccommodationGrants } from './tertiary-accommodation.grants';

// No role expansion, implicit delegation or cross-purpose fallback.
export async function examSchools(
  db: SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
  capability: TertiaryAccommodationCapability,
) {
  if (capability !== EXAM_READ && capability !== EXAM_APPROVE) return [];
  const now = new Date();
  const rows = await db.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: principalId,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      role: null,
      organization_id: { not: null },
      operations: { has: capability },
      mfa_condition: 'REQUIRED',
      granted_by: { not: principalId },
      purposes: { isEmpty: true },
      forbidden_purposes: { isEmpty: true },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, organization_id: true },
    take: 201,
  });
  if (rows.length > 200)
    throw new ServiceUnavailableException('Incomplete grant read');
  if (!rows.length) return [];
  const revoked = await db.access_grant_revocations.findMany({
    where: { tenant_id: tenantId, grant_id: { in: rows.map((r) => r.id) } },
    select: { grant_id: true },
    take: 201,
  });
  if (revoked.length > 200)
    throw new ServiceUnavailableException('Incomplete revocation read');
  const gone = new Set(revoked.map((r) => r.grant_id));
  const ids = rows.flatMap((r) =>
    r.organization_id && !gone.has(r.id) ? [r.organization_id] : [],
  );
  return [...(await activeLeafSchools(db, tenantId, ids))];
}

@Injectable()
export class StoredExamGrants extends TertiaryAccommodationGrants {
  constructor(private readonly db: PrismaService) {
    super();
  }
  schoolsWith(
    tenantId: string,
    principalId: string,
    capability: TertiaryAccommodationCapability,
    secondFactor = false,
  ) {
    // Housing goes through the one school-capability reader (feature 30
    // FR-072): staff membership, window, revocation and second factor.
    if (
      capability === HOUSING_READ ||
      capability === HOUSING_DRAFT ||
      capability === HOUSING_APPROVE
    ) {
      return schoolsWhereCapabilityHeld(
        tenantId,
        capability,
        principalId,
        new Date(),
        this.db,
        secondFactor,
      );
    }
    return examSchools(this.db, tenantId, principalId, capability);
  }
}
