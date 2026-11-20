import { createHash } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { auditClinicRead } from './clinic-visits-controller.helper';
import { ClinicVisitsService } from './clinic-visits.service';
import { HealthProfileService } from '../health/health-profile.service';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';

const TENANT = 'tenant-1';
const STUDENT = 'stu-sentinel-77';
const VISIT = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantWide: true, organizationIds: [] };
const SECRETS = ['SENT-DIAG', 'SENT-RX-DRUG', 'SENT-NOTE'];

const visit = {
  id: VISIT,
  tenant_id: TENANT,
  organization_id: 'school-a',
  student_id: STUDENT,
  visit_date: new Date('2026-11-02'),
  visit_time: new Date('1970-01-01T09:30:00Z'),
  complaint: SECRETS[0],
  notes: SECRETS[2],
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: null,
  status: 'observation',
  created_at: new Date('2026-11-02'),
  updated_at: new Date('2026-11-02'),
  deleted_at: null,
};

describe('INV-SEC-005 INV-TRUTH-015 FR-012 clinical audit, errors and unknown state', () => {
  it('INV-SEC-005 INV-TRUTH-015 FR-012: the read audit fact and a missing-visit error carry no clinical content or raw learner id, and withheld clinical content is flagged unknown, never emptied', async () => {
    // Audit fact: the learner appears only as a one-way reference.
    const logAwait = jest.fn().mockResolvedValue(undefined);
    await auditClinicRead(
      { logAwait } as unknown as AuditService,
      { user: { tenant_id: TENANT, sub: 'user-1' } } as Request,
      'student-history',
      STUDENT,
    );
    const fact = logAwait.mock.calls[0][0];
    expect(fact.resourceId).toBe(
      createHash('sha256').update(STUDENT).digest('hex'),
    );
    expect(JSON.stringify(fact)).not.toContain(STUDENT);
    expect(fact.changes).toEqual({ scope: 'student-history' });

    // Error body for a missing visit.
    const noRows = {
      clinic_visits: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const error = await new ClinicVisitsService(
      noRows as unknown as PrismaService,
    )
      .update(TENANT, VISIT, { complaint: 'x' }, SCOPE)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
    const body = JSON.stringify((error as NotFoundException).getResponse());
    expect(body).not.toContain(STUDENT);
    for (const s of SECRETS) expect(body).not.toContain(s);

    // Unknown state: without clinical read authority the response says
    // "withheld" and carries no complaint/diagnosis/notes keys that would read
    // as "none".
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      clinic_visits: { findMany: jest.fn().mockResolvedValue([visit]) },
      clinic_visit_items: { findMany: jest.fn().mockResolvedValue([]) },
      immunization_records: { findMany: jest.fn().mockResolvedValue([]) },
      student_medical_records: { findFirst: jest.fn() },
    };
    const profile = await new HealthProfileService(
      prisma as unknown as PrismaService,
      { decrypt: jest.fn() } as unknown as EncryptionService,
      { hasClinicalReadAuthority: jest.fn().mockResolvedValue(false) },
    ).getProfile(TENANT, STUDENT, SCOPE, 'user-1');
    expect(profile.clinical_content_withheld).toBe(true);
    expect(profile.medicalRecord).toBeNull();
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
    expect(prisma.clinic_visit_items.findMany).not.toHaveBeenCalled();
    const serialised = JSON.stringify(profile);
    for (const s of SECRETS) expect(serialised).not.toContain(s);
    for (const key of [
      'complaint',
      'diagnosis',
      'treatment',
      'prescription',
      'notes',
    ]) {
      expect(profile.clinicVisits[0]).not.toHaveProperty(key);
    }
  });
});
