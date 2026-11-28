import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CreateClinicVisitDto } from './dto/create-clinic-visit.dto';
import { UpdateClinicVisitDto } from './dto/update-clinic-visit.dto';

type Row = Prisma.clinic_visitsGetPayload<Record<string, never>>;

function parseClinicTime(value?: string): Date | undefined {
  if (!value) return undefined;
  const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  return new Date(`1970-01-01T${full}Z`);
}

/** Whitelist create fields and stamp all server-owned identity columns. */
export function buildClinicVisitCreateData(
  tenantId: string,
  organizationId: string,
  dto: CreateClinicVisitDto,
  userId?: string,
): Prisma.clinic_visitsCreateInput {
  if (!dto.visit_date) {
    throw new BadRequestException('visit_date is required');
  }
  return {
    tenant_id: tenantId,
    organization_id: organizationId,
    student_id: dto.student_id,
    complaint: dto.complaint,
    status: dto.status ?? 'observation',
    temperature: dto.temperature ?? null,
    blood_pressure: dto.blood_pressure ?? null,
    weight: dto.weight ?? null,
    referred_to: dto.referred_to ?? null,
    return_to_class: dto.return_to_class ?? true,
    attended_by: userId ?? null,
    notes: dto.notes ?? null,
    visit_date: new Date(`${dto.visit_date}T00:00:00Z`),
    ...(dto.visit_time ? { visit_time: parseClinicTime(dto.visit_time) } : {}),
  };
}

/**
 * Whitelist mutable visit fields; attended_by remains immutable. Diagnosis,
 * treatment and prescription are clinical items (clinic-visit-items.helper),
 * written in the same transaction, never on this row.
 */
export function buildClinicVisitUpdateData(
  dto: UpdateClinicVisitDto,
): Prisma.clinic_visitsUpdateInput {
  const data: Prisma.clinic_visitsUpdateInput = { updated_at: new Date() };
  const assign = <K extends keyof UpdateClinicVisitDto>(key: K) => {
    if (dto[key] !== undefined) {
      (data as Record<string, unknown>)[key] = dto[key];
    }
  };
  (
    [
      'student_id',
      'complaint',
      'status',
      'temperature',
      'blood_pressure',
      'weight',
      'referred_to',
      'return_to_class',
      'notes',
    ] as (keyof UpdateClinicVisitDto)[]
  ).forEach(assign);
  if (dto.visit_date) {
    data.visit_date = new Date(`${dto.visit_date}T00:00:00Z`);
  }
  if (dto.visit_time) data.visit_time = parseClinicTime(dto.visit_time);
  return data;
}

/**
 * R9-22: idempotent offline-replay write for a clinic visit.
 *
 * A device reuses ONE client-minted UUID for the online POST `id` and the
 * offline-replay op, so a write the server committed but whose response was
 * lost dedupes here instead of double-inserting a medical record. The
 * existence check is tenant-scoped, so a guessed/foreign id can never overwrite
 * another tenant's clinic record.
 *
 * The replay branch is a strict NO-OP: it returns the stored row untouched and
 * never re-applies the create payload. `ClinicVisitsService.create` builds
 * `data` with every optional clinical field coerced to a value (`diagnosis ??
 * null`, `status ?? 'observation'`, `return_to_class ?? true`), so writing it
 * over an existing row would silently erase clinical edits (diagnosis,
 * treatment, prescription, referral) made between the original create and the
 * replay — first write wins on a create, later edits belong to PATCH.
 *
 * Returns the stored row when the id already exists; returns null when the
 * caller should fall through to a fresh `create` (stamping `data.id`).
 */
export async function upsertClinicVisitById(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  id: string,
  data: Prisma.clinic_visitsCreateInput,
): Promise<Row | null> {
  const existing = await prisma.clinic_visits.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!existing) {
    data.id = id;
    return null;
  }
  // FR-010: a replay may only return a visit of the caller's own school. The
  // same answer as an unknown id, so a foreign id is not confirmed to exist.
  // An erasure-restricted visit is withheld the same way.
  if (existing.organization_id !== organizationId || existing.restricted_at) {
    throw new NotFoundException('Clinic visit not found');
  }
  return existing;
}
