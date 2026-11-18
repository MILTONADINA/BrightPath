import { BadRequestException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { AuditService } from '../audit/audit.service';
import { assertNoConflict, throwSyncConflict } from './sync-upsert.helpers';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncUpsertResult } from './sync-upsert.runners';
import { atTimestampVersion } from '../common/timestamp-version';

/** HH:mm or HH:mm:ss → a Date carrying only the time (matches the
 *  clinic-visits service's mapping for the @db.Time(6) column). */
function parseVisitTime(t: string): Date {
  const full = /^\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
  return new Date(`1970-01-01T${full}Z`);
}

function parseVisitDate(value: string | undefined): Date {
  if (!value) throw new BadRequestException('visit_date is required');
  return new Date(`${value}T00:00:00Z`);
}

/**
 * Optional clinical columns a device may send. Every one is NULLABLE in
 * `clinic_visits` (schema.prisma:6311-6320: `diagnosis String?` … `notes
 * String?`, `return_to_class Boolean? @default(true)`), so an explicit `null`
 * is a legitimate "the nurse cleared this field" and MUST be written;
 * `undefined` (key absent from the sync payload) means "the device never
 * touched it" and must be omitted so the stored value survives.
 *
 * The presence test is `!== undefined`, never truthiness: `weight: 0`,
 * `return_to_class: false` and `notes: ''` are real values a truthiness check
 * would silently drop.
 */
const NULLABLE_CLINICAL_FIELDS = [
  'diagnosis',
  'treatment',
  'prescription',
  'temperature',
  'blood_pressure',
  'weight',
  'referred_to',
  'return_to_class',
  'notes',
] as const;

/**
 * UPDATE payload: ONLY the columns the payload actually SUPPLIED.
 *
 * A device syncs a partial edit (it changed `status`, nothing else). Building
 * one full-record object with `?? null` fallbacks — the shape the CREATE branch
 * legitimately uses, because a fresh row has nothing to lose — and applying it
 * verbatim on UPDATE overwrote diagnosis / treatment / prescription /
 * temperature / blood_pressure / weight / referred_to / notes with NULL:
 * irreversible destruction of a medical record. Same class of bug as the
 * offline-replay overwrite fixed in clinic-visits.helpers.ts
 * (`upsertClinicVisitById` — replay is a strict no-op there for the same
 * reason); the two offline paths now agree: never re-apply a create-shaped
 * payload over an existing clinical row.
 *
 * `student_id`, `complaint` and `attended_by` are unconditional: the DTO marks
 * the first two REQUIRED (they are always supplied) and `attended_by` is
 * server-derived, never client-nullable.
 */
function buildClinicUpdate(
  dto: SyncPushClinicVisitDto,
  userId: string,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    student_id: dto.student_id,
    complaint: dto.complaint,
    attended_by: userId,
    // The tenant-local business date is mandatory at ingress. Re-applying it
    // on an update preserves the original capture date and can never fall
    // through to the database session's CURRENT_DATE.
    visit_date: parseVisitDate(dto.visit_date),
    ...(dto.visit_time ? { visit_time: parseVisitTime(dto.visit_time) } : {}),
  };
  const supplied = dto as unknown as Record<string, unknown>;
  for (const key of NULLABLE_CLINICAL_FIELDS) {
    if (supplied[key] !== undefined) patch[key] = supplied[key];
  }
  // `status varchar(20) NOT NULL DEFAULT 'observation'`
  // (20260604200000_clinic_visits_add_status.sql) — a null would violate the
  // NOT NULL constraint and fail the whole replay, so null (like absent) leaves
  // the stored disposition intact rather than being written.
  if (dto.status != null) patch.status = dto.status;
  return patch;
}

/**
 * Tenant-scoped, FK-validated, idempotent, last-write-wins upsert of an offline
 * clinic visit. tenant_id + attended_by are server-derived; the student must
 * belong to the caller's tenant (cross-tenant guard). The client UUID makes
 * replay idempotent.
 */
export async function upsertClinicVisit(
  prisma: JoinableDbClient,
  audit: AuditService,
  dto: SyncPushClinicVisitDto,
  userId: string,
  tenantId: string,
): Promise<SyncUpsertResult> {
  // FR-010: the visit takes the learner's own school, read in the same query
  // that proves the learner belongs to the caller's tenant.
  const student = await prisma.students.findFirst({
    where: { id: dto.student_id, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student) {
    throw new DomainException(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
      'Student not found in your tenant',
      { id: dto.student_id },
    );
  }

  // CREATE-ONLY payload. The `?? null` / `?? true` / `?? 'observation'`
  // fallbacks are correct HERE and only here: the row does not exist yet, so
  // coalescing an absent field destroys nothing. Deliberately NOT reused on the
  // UPDATE branch — see buildClinicUpdate.
  const createData = {
    organization_id: student.organization_id,
    student_id: dto.student_id,
    complaint: dto.complaint,
    // The on-device capture time, NOT the sync time — a visit logged offline
    // and replayed hours/days later must keep its true date/time or the clinic
    // history, today view, and daily stats report the wrong day. The DTO and
    // this runner both reject omission rather than guessing from a DB timezone.
    visit_date: parseVisitDate(dto.visit_date),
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
    // A payload without a base version is create-shaped. If its response was
    // lost, replaying the original clinical values after a nurse correction
    // must be a strict no-op: first CREATE wins; later edits carry a base and
    // use the CAS below. This is the same contract as upsertClinicVisitById.
    if (!dto._base_updated_at) {
      return {
        success: true,
        id: existing.id,
        server_updated_at: existing.updated_at.toISOString(),
        created: false,
      };
    }
    assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
    const updatedAt = new Date(
      Math.max(Date.now(), existing.updated_at.getTime() + 1),
    );
    const data = {
      ...buildClinicUpdate(dto, userId),
      organization_id: student.organization_id,
      updated_at: updatedAt,
    };
    // Compare-and-swap the exact version checked above. PostgreSQL rechecks
    // this predicate after a concurrent row updater commits, so only one
    // writer based on version T can win. updateManyAndReturn also gives us
    // the exact committed version without a racy post-success read.
    const [u] = await prisma.clinic_visits.updateManyAndReturn({
      where: {
        id: existing.id,
        tenant_id: tenantId,
        updated_at: atTimestampVersion(existing.updated_at),
      },
      data,
    });
    if (!u) {
      const current = await prisma.clinic_visits.findFirst({
        where: { id: existing.id, tenant_id: tenantId },
      });
      throwSyncConflict(current ?? existing);
    }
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
    data: { id: dto.id, tenant_id: tenantId, ...createData },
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
