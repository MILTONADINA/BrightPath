import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { assertNoConflict, assertOwnedInTenant } from './sync-upsert.helpers';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncUpsertResult } from './sync-upsert.runners';

/** HH:mm or HH:mm:ss → a Date carrying only the time (matches the
 *  clinic-visits service's mapping for the @db.Time(6) column). */
function parseVisitTime(t: string): Date {
  const full = /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
  return new Date(`1970-01-01T${full}Z`);
}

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
    // The on-device capture time, NOT the sync time — a visit logged offline
    // and replayed hours/days later must keep its true date/time or the clinic
    // history, today view, and daily stats report the wrong day. Absent (old
    // clients), the DB defaults (CURRENT_DATE/CURRENT_TIME) apply.
    ...(dto.visit_date
      ? { visit_date: new Date(`${dto.visit_date}T00:00:00Z`) }
      : {}),
    ...(dto.visit_time ? { visit_time: parseVisitTime(dto.visit_time) } : {}),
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

  // BDB-5: dedup lookup keys on the client-generated PK and MUST see
  // soft-deleted rows (no deleted_at filter) — otherwise an op replayed after
  // its visit was soft-deleted would try to re-create the same id and hit a
  // PK violation. A soft-deleted row stays soft-deleted (the update below
  // never clears deleted_at), so the delete still wins.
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
