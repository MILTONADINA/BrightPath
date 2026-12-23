import type { Prisma } from '@prisma/client';
import type { AcademicResourcePublishDto } from './academic-resource-version-facility.dto';
import { LINKED_RESOURCE_SELECT } from './academic-resource-version-facility.helper';
import { storedSafety } from './academic-resource-version.helper';
import { toDbDate } from './academic-version-common.helper';

/** Appends one published resource version inside the writer's transaction. */
export function appendVersion(
  tx: Prisma.TransactionClient,
  dto: AcademicResourcePublishDto,
  next: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    digest: string;
    key: string;
    versionNo: number;
    facilityId: string | null;
  },
) {
  return tx.academic_resource_versions.create({
    data: {
      tenant_id: next.tenantId,
      organization_id: next.organizationId,
      resource_key: next.key,
      version_no: next.versionNo,
      name: dto.name,
      resource_kind: dto.resource_kind,
      capacity: dto.capacity,
      effective_from: toDbDate(dto.effective_from),
      availability: dto.availability.map((w) => ({ ...w })),
      accessibility: dto.accessibility,
      safety_assertions: storedSafety(dto).map((s) => ({ ...s })),
      evidence_provenance: dto.evidence_provenance,
      facility_id: next.facilityId,
      status: 'published',
      published_by: next.actorId,
      intent_id: dto.intent_id,
      intent_digest: next.digest,
    },
    select: LINKED_RESOURCE_SELECT,
  });
}
