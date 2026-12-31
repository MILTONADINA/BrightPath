import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { policyView } from './enrolment-policy-helper';

/**
 * Feature 31 FR-041: the current published policy of the one school the grant
 * names, or null. Several granted schools cannot be answered with one policy.
 */
export async function readPublishedPolicyView(
  prisma: Pick<PrismaService, 'enrolment_prerequisite_policy_versions'>,
  tenantId: string,
  schools: readonly string[],
) {
  if (schools.length !== 1) {
    throw new ConflictException({
      code: 'ENROLMENT_SCHOOL_NOT_SINGLE',
      message: 'Your access names more than one school',
    });
  }
  const row = await prisma.enrolment_prerequisite_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: schools[0],
      status: 'published',
    },
    orderBy: { version_no: 'desc' },
  });
  return { policy: row ? policyView(row) : null };
}
