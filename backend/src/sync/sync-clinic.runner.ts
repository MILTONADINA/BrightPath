import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { assertNoConflict, assertOwnedInTenant } from './sync-upsert.helpers';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncUpsertResult } from './sync-upsert.runners';

/**
 * Tenant-scoped, FK-validated, idempotent, last-write-wins upsert of an offline
 * clinic visit. tenant_id + attended_by are server-derived; the student must
 * belong to the caller's tenant (cross-tenant guard). The client UUID makes
 * replay idempotent.
 */
export async function upsertClinicVisit(
  prisma: PrismaService,
  audit: AuditService,
  dto: SyncPushClinicVisitDto,
  userId: string,
  tenantId: string,
): Promise<SyncUpsertResult> {
  await assertOwnedInTenant(
    prisma,
    'students',
    dto.student_id,
    tenantId,
    'Student',
  );

  const data = {
    student_id: dto.student_id,
    complaint: dto.complaint,
    diagnosis: dto.diagnosis ?? null,
    treatment: dto.treatment ?? null,
    prescription: dto.prescription ?? null,
    temperature: dto.temperature ?? null,
    blood_pressure: dto.blood_pressure ?? null,
    weight: dto.weight ?? null,
    referred_to: dto.referred_to ?? null,
    return_to_class: dto.return_to_class ?? true,
    notes: dto.notes ?? null,
    status: dto.status ?? 'observation',
    attended_by: userId,
  };

  const existing = await prisma.clinic_visits.findFirst({
    where: { id: dto.id, tenant_id: tenantId },
  });
  if (existing) {
    assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
    const u = await prisma.clinic_visits.update({
      where: { id: existing.id },
      data: { ...data, updated_at: new Date() },
    });
    audit.log({
      tenantId,
      userId,
      action: 'UPDATE',
      resourceType: 'ClinicVisit',
      resourceId: existing.id,
      changes: { via: 'offline-sync' },
    });
    return {
      success: true,
      id: existing.id,
      server_updated_at: u.updated_at.toISOString(),
      created: false,
    };
  }

  const c = await prisma.clinic_visits.create({
    data: { id: dto.id, tenant_id: tenantId, ...data },
  });
  audit.log({
    tenantId,
    userId,
    action: 'CREATE',
    resourceType: 'ClinicVisit',
    resourceId: c.id,
    changes: { via: 'offline-sync' },
  });
  return {
    success: true,
    id: c.id,
    server_updated_at: c.updated_at.toISOString(),
    created: true,
  };
}
