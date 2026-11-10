import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';

export interface CurrentConsentPolicy {
  id: string;
  version_no: number;
}

/**
 * FR-002 / LB-07: the school's consent/assent policy is versioned configuration
 * with no platform default. Returns the school's latest published version, or
 * refuses with a registered code so the caller writes nothing.
 */
export async function requireCurrentConsentPolicy(
  prisma: Pick<PrismaService, 'clinical_consent_policy_versions'>,
  tenantId: string,
  organizationId: string,
): Promise<CurrentConsentPolicy> {
  const current = await prisma.clinical_consent_policy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version_no: 'desc' },
    select: { id: true, version_no: true },
  });
  if (!current) {
    throw new DomainException(
      ErrorCode.CLINICAL_CONSENT_POLICY_MISSING,
      'No consent/assent policy is published for this school',
    );
  }
  return current;
}
