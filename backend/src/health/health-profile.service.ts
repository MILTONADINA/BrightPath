import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

const TAKE_CAP = 1000;

/** Medical-record fields encrypted at rest (mirrors MedicalRecordsEncryptionService). */
const ENCRYPTED_FIELDS = [
  'blood_group',
  'known_allergies',
  'current_medications',
  'insurance_policy_number',
  'genotype',
] as const;

interface ClinicVisitDto {
  id: string;
  tenant_id: string;
  student_id: string;
  visit_date: Date;
  visit_time: Date;
  complaint: string;
  diagnosis: string | null;
  treatment: string | null;
  prescription: string | null;
  temperature: number | null;
  blood_pressure: string | null;
  weight: number | null;
  referred_to: string | null;
  return_to_class: boolean;
  attended_by: string | null;
  notes: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
}

export interface StudentHealthProfile {
  clinicVisits: ClinicVisitDto[];
  immunizations: unknown[];
  medicalRecord: Record<string, unknown> | null;
}

/**
 * Aggregates a single student's health profile (clinic visits + immunization
 * records + medical record) into one tenant-scoped read for the portal's
 * getStudentHealthProfile(). All access derives tenant from the caller's JWT.
 */
@Injectable()
export class HealthProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private decryptRecord(
    record: Record<string, unknown>,
  ): Record<string, unknown> {
    const result = { ...record };
    for (const field of ENCRYPTED_FIELDS) {
      const value = result[field];
      if (value !== undefined && value !== null && value !== '') {
        try {
          result[field] = this.encryption.decrypt(String(value));
        } catch {
          // Legacy unencrypted data — leave as-is.
        }
      }
    }
    return result;
  }

  private async clinicVisits(
    tenantId: string,
    studentId: string,
  ): Promise<ClinicVisitDto[]> {
    const rows = await this.prisma.clinic_visits.findMany({
      where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
      orderBy: { visit_date: 'desc' },
      take: TAKE_CAP,
    });
    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      student_id: r.student_id,
      visit_date: r.visit_date,
      visit_time: r.visit_time,
      complaint: r.complaint,
      diagnosis: r.diagnosis,
      treatment: r.treatment,
      prescription: r.prescription,
      temperature: r.temperature == null ? null : Number(r.temperature),
      blood_pressure: r.blood_pressure,
      weight: r.weight == null ? null : Number(r.weight),
      referred_to: r.referred_to,
      return_to_class: r.return_to_class ?? true,
      attended_by: r.attended_by,
      notes: r.notes,
      status: r.status,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  }

  private immunizations(
    tenantId: string,
    studentId: string,
  ): Promise<unknown[]> {
    return this.prisma.immunization_records.findMany({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { administration_date: 'desc' },
      take: TAKE_CAP,
    });
  }

  private async medicalRecord(
    tenantId: string,
    studentId: string,
  ): Promise<Record<string, unknown> | null> {
    const record = await this.prisma.student_medical_records.findFirst({
      where: { tenant_id: tenantId, student_id: studentId },
    });
    return record ? this.decryptRecord(record) : null;
  }

  /** Full tenant-scoped health profile for one student (honest empty on no tenant). */
  async getProfile(
    userId: string,
    studentId: string,
  ): Promise<StudentHealthProfile> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) {
      return { clinicVisits: [], immunizations: [], medicalRecord: null };
    }
    const [clinicVisits, immunizations, medicalRecord] = await Promise.all([
      this.clinicVisits(tenantId, studentId),
      this.immunizations(tenantId, studentId),
      this.medicalRecord(tenantId, studentId),
    ]);
    return { clinicVisits, immunizations, medicalRecord };
  }
}
