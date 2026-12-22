import type { Prisma } from '@prisma/client';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { PublishOfferingDto } from './dto/tertiary-offering-publication.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { currentWorkloadRule } from './university-lecturer-assignment.helper';

/** The publication, the offering's effective capacity, its lecturer assignments and the audit row. */
export async function writeOfferingPublication(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  dto: PublishOfferingDto,
  load: { creditHundredths: number; contactHundredths: number },
  effective: number,
  today: Date,
): Promise<{
  id: string;
  tenant_id: string;
  offering_id: string;
  organization_id: string;
  effective_capacity: number;
}> {
  const tenantId = context.tenantId;
  const row = await tx.tertiary_offering_publications.create({
    data: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      offering_id: dto.offering_id,
      catalogue_publication_version: dto.catalogue_publication_version,
      programme_key: dto.programme_key,
      programme_version: dto.programme_version,
      period_key: dto.period_key,
      period_version: dto.period_version,
      delivery_provider: dto.delivery_provider,
      category: dto.category,
      physical_capacity: dto.capacity.physical,
      instructional_capacity: dto.capacity.instructional,
      safety_capacity: dto.capacity.safety,
      capacity_override: dto.capacity.approved_override ?? null,
      effective_capacity: effective,
      slot_starts_at: dto.slot_starts_at ? new Date(dto.slot_starts_at) : null,
      slot_ends_at: dto.slot_ends_at ? new Date(dto.slot_ends_at) : null,
      intent_id: dto.intent_id,
      actor_id: context.userId,
    },
  });
  await tx.course_offerings.updateMany({
    where: {
      id: dto.offering_id,
      tenant_id: tenantId,
      organization_id: dto.organization_id,
    },
    data: { max_enrollment: effective },
  });
  // The same published rule the publication was validated against.
  const rule = await currentWorkloadRule(
    tx,
    { tenant_id: tenantId, organization_id: dto.organization_id },
    today,
  );
  for (const staffId of dto.lecturer_ids) {
    await tx.tertiary_lecturer_assignments.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        staff_id: staffId,
        offering_id: dto.offering_id,
        credit_hundredths: load.creditHundredths,
        contact_hundredths: load.contactHundredths,
        rule_version: rule.version,
        publication_id: row.id,
        actor_id: context.userId,
      },
    });
  }
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: tenantId,
      user_id: context.userId,
      action: 'tertiary.offering.published',
      resource_type: 'tertiary_offering_publication',
      resource_id: row.id,
      school_id: dto.organization_id,
      changes: {
        offering_id: dto.offering_id,
        effective_capacity: effective,
        lecturer_count: dto.lecturer_ids.length,
      },
      status: 'success',
    },
  });
  return row;
}
