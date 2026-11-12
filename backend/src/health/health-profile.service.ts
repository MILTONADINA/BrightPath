import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { decryptMedicalRecord } from '../medical-records/medical-records-crypto.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { decideClinicalProjection } from '../common/graph-clinical-policy-helper';
import { assertHealthStudentAccess } from './health-organization-scope.helper';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from '../medical-records/student-medical-record-applied.select';
import {
  HEALTH_CLINICAL_READ_PORT,
  type HealthClinicalReadPort,
} from './health-clinical-read.port';
import {
  readClinicVisitItems,
  type ClinicVisitClinicalFields,
} from '../clinic-visits/clinic-visit-items.helper';

const TAKE_CAP = 1000;

interface ClinicVisitDto {
  id: string;
  tenant_id: string;
  student_id: string;
  visit_date: Date;
  visit_time: Date;
  temperature: number | null;
  blood_pressure: string | null;
  weight: number | null;
  referred_to: string | null;
  return_to_class: boolean;
  attended_by: string | null;
  status: string;
  created_at: Date;
  updated_at: Date;
  /** Present only when clinical content was readable; absent means withheld. */
  complaint?: string;
  diagnosis?: string | null;
  treatment?: string | null;
  prescription?: string | null;
  notes?: string | null;
}

export interface StudentHealthProfile {
  clinicVisits: ClinicVisitDto[];
  immunizations: unknown[];
  medicalRecord: Record<string, unknown> | null;
  /**
   * True when complaints, diagnoses, treatments, prescriptions, notes and the
   * medical record were withheld. Withheld content is unknown to the reader,
   * never "none" (BP-HEALTH-ENCOUNTER-001, INV-TRUTH-015).
   */
  clinical_content_withheld: boolean;
}

/**
 * Aggregates a single student's health profile (clinic visits + immunization
 * records + medical record) into one tenant-scoped read for the portal's
 * getStudentHealthProfile(). All access derives tenant from the caller's JWT.
 * Clinical content is returned only to an actor holding the clinical read
 * capability (FR-002); the capability is read from the port at call time.
 */
@Injectable()
export class HealthProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    @Inject(HEALTH_CLINICAL_READ_PORT)
    private readonly clinicalRead: HealthClinicalReadPort,
  ) {}

  private decryptRecord(
    record: Record<string, unknown>,
  ): Record<string, unknown> {
    return decryptMedicalRecord(record, this.encryption);
  }

  private async clinicVisits(
    tenantId: string,
    studentId: string,
    withClinical: boolean,
  ): Promise<ClinicVisitDto[]> {
    const rows = await this.prisma.clinic_visits.findMany({
      where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
      orderBy: { visit_date: 'desc' },
      take: TAKE_CAP,
    });
    // US-07.1: clinical items are read only under the clinical read capability.
    const items = withClinical
      ? await readClinicVisitItems(
          this.prisma,
          tenantId,
          rows.map((r) => r.id),
        )
      : new Map<string, ClinicVisitClinicalFields>();
    return rows.map((r) => {
      const base: ClinicVisitDto = {
        id: r.id,
        tenant_id: r.tenant_id,
        student_id: r.student_id,
        visit_date: r.visit_date,
        visit_time: r.visit_time,
        temperature: r.temperature == null ? null : Number(r.temperature),
        blood_pressure: r.blood_pressure,
        weight: r.weight == null ? null : Number(r.weight),
        referred_to: r.referred_to,
        return_to_class: r.return_to_class ?? true,
        attended_by: r.attended_by,
        status: r.status,
        created_at: r.created_at,
        updated_at: r.updated_at,
      };
      if (!withClinical) return base;
      const clinical = items.get(r.id) ?? {};
      return {
        ...base,
        complaint: r.complaint,
        diagnosis: clinical.diagnosis ?? null,
        treatment: clinical.treatment ?? null,
        prescription: clinical.prescription ?? null,
        notes: r.notes,
      };
    });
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
      select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
    });
    return record ? this.decryptRecord(record) : null;
  }

  /**
   * Clinical read is denied unless an actor is named and the port grants it. A
   * missing actor is treated as no capability, so nothing clinical is decrypted.
   */
  private async hasClinicalRead(
    tenantId: string,
    studentId: string,
    actorId: string | undefined,
  ): Promise<boolean> {
    if (!actorId) return false;
    return this.clinicalRead.hasClinicalReadAuthority({
      tenantId,
      studentId,
      actorId,
    });
  }

  /** Full tenant-scoped health profile for one student (honest empty on no tenant). */
  async getProfile(
    tenantId: string,
    studentId: string,
    scope?: ActorOrganizationScope,
    actorId?: string,
  ): Promise<StudentHealthProfile> {
    await assertHealthStudentAccess(this.prisma, tenantId, studentId, scope);
    const withClinical =
      decideClinicalProjection(
        await this.hasClinicalRead(tenantId, studentId, actorId),
      ) === 'clinical';
    const [clinicVisits, immunizations, medicalRecord] = await Promise.all([
      this.clinicVisits(tenantId, studentId, withClinical),
      this.immunizations(tenantId, studentId),
      withClinical ? this.medicalRecord(tenantId, studentId) : null,
    ]);
    return {
      clinicVisits,
      immunizations,
      medicalRecord,
      clinical_content_withheld: !withClinical,
    };
  }
}
