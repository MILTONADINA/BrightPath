import type { Prisma } from '@prisma/client';
import type { SchoolRecordActor } from './school-record.types';

/**
 * One audit fact on the same transaction as the version or publication. Ids
 * and the family only: no payload, name or reason text.
 */
export async function writeSchoolRecordAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs' | 'schools'>,
  actor: SchoolRecordActor,
  action: 'school_record.drafted' | 'school_record.published',
  version: {
    id: string;
    organization_id: string;
    family: string;
    version_no: number;
  },
): Promise<void> {
  const school = await tx.schools.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: version.organization_id,
    },
    select: { id: true },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action,
      resource_type: 'school_record',
      resource_id: version.id,
      school_id: school?.id ?? null,
      changes: {
        organization_id: version.organization_id,
        family: version.family,
        version_no: version.version_no,
      },
      status: 'success',
    },
  });
}
