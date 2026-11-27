import { NotFoundException } from '@nestjs/common';
import { HealthProfileService } from './health-profile.service';
import {
  UnconfiguredHealthClinicalRead,
  type HealthClinicalReadPort,
} from './health-clinical-read.port';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';

/**
 * FR-002 (BP-HEALTH-ENCOUNTER-001) behaviour spec. A general learner profile cannot
 * read diagnoses or clinical free text. Clinical content is returned only to an
 * actor the clinical read port grants; without it the content is withheld and the
 * response says so, rather than showing a null that would read as "none".
 */

const asPrisma = (value: object) => value as PrismaService;
const asEncryption = (value: object) => value as EncryptionService;

const TENANT = 'ten-1';
const STUDENT = 'stu-1';
const ACTOR = 'user-nurse-1';
const SCOPE = { tenantWide: true, organizationIds: [] };

const VISIT = {
  id: 'visit-1',
  tenant_id: TENANT,
  student_id: STUDENT,
  visit_date: new Date('2026-11-02'),
  visit_time: new Date('1970-01-01T09:30:00Z'),
  complaint: 'headache and fever',
  diagnosis: 'suspected malaria',
  treatment: 'oral rehydration',
  prescription: 'artemether 20mg',
  notes: 'sent home at noon',
  temperature: 38.4,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: false,
  attended_by: 'user-nurse-1',
  status: 'observation',
  created_at: new Date('2026-11-02'),
  updated_at: new Date('2026-11-02'),
  deleted_at: null,
};

const CLINICAL_KEYS = [
  'complaint',
  'diagnosis',
  'treatment',
  'prescription',
  'notes',
];

describe('FR-002 learner profile does not disclose diagnoses or clinical free text', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: { findMany: jest.Mock };
    clinic_visit_items: { findMany: jest.Mock };
    immunization_records: { findMany: jest.Mock };
    student_medical_records: { findFirst: jest.Mock };
  };
  let decrypt: jest.Mock;

  const build = (port: HealthClinicalReadPort) =>
    new HealthProfileService(asPrisma(prisma), asEncryption({ decrypt }), port);

  beforeEach(() => {
    decrypt = jest.fn((value: string) => `dec(${value})`);
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT, organization_id: 'school-a' }),
      },
      clinic_visits: { findMany: jest.fn().mockResolvedValue([VISIT]) },
      // US-07.1: the diagnosis and prescription are clinical items, not columns.
      clinic_visit_items: {
        findMany: jest.fn().mockResolvedValue([
          {
            visit_id: VISIT.id,
            kind: 'diagnosis',
            content: 'suspected malaria',
          },
          {
            visit_id: VISIT.id,
            kind: 'prescription',
            content: 'artemether 20mg',
          },
        ]),
      },
      immunization_records: { findMany: jest.fn().mockResolvedValue([]) },
      student_medical_records: {
        findFirst: jest.fn().mockResolvedValue({ allergies: 'ENC_A' }),
      },
    };
  });

  it('FR-002 by default the visit complaint, diagnosis, treatment, prescription and notes are withheld', async () => {
    const service = build(new UnconfiguredHealthClinicalRead());
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    const visit = profile.clinicVisits[0];
    for (const key of CLINICAL_KEYS) {
      expect(visit).not.toHaveProperty(key);
    }
    expect(JSON.stringify(profile)).not.toMatch(
      /malaria|rehydration|artemether|headache|sent home/,
    );
  });

  it('FR-002 a withheld field is absent, never a null that reads as "no diagnosis"', async () => {
    const service = build(new UnconfiguredHealthClinicalRead());
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    expect(profile.clinicVisits[0].diagnosis).toBeUndefined();
    expect(profile.clinicVisits[0].prescription).toBeUndefined();
    expect(profile.clinical_content_withheld).toBe(true);
  });

  it('FR-002 the medical record is neither read nor decrypted when clinical content is withheld', async () => {
    const service = build(new UnconfiguredHealthClinicalRead());
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    expect(profile.medicalRecord).toBeNull();
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
    expect(decrypt).not.toHaveBeenCalled();
  });

  it('FR-002 no named actor means no clinical capability, so the port is not consulted and nothing clinical is read', async () => {
    const port = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(true),
    };
    const service = build(port);
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE);
    expect(port.hasClinicalReadAuthority).not.toHaveBeenCalled();
    expect(profile.clinical_content_withheld).toBe(true);
    expect(profile.clinicVisits[0]).not.toHaveProperty('diagnosis');
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
  });

  it('FR-002 an explicit denial from the clinical read port withholds the content', async () => {
    const port = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(false),
    };
    const service = build(port);
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    expect(profile.clinical_content_withheld).toBe(true);
    expect(profile.clinicVisits[0]).not.toHaveProperty('treatment');
  });

  it('FR-002 the port is asked about the tenant, the learner and the named actor only', async () => {
    const port = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(false),
    };
    const service = build(port);
    await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    expect(port.hasClinicalReadAuthority).toHaveBeenCalledWith({
      tenantId: TENANT,
      studentId: STUDENT,
      actorId: ACTOR,
    });
  });

  it('FR-002 with the clinical capability granted the content is returned and the flag is false', async () => {
    const port = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(true),
    };
    const service = build(port);
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    expect(profile.clinical_content_withheld).toBe(false);
    expect(profile.clinicVisits[0]).toMatchObject({
      diagnosis: 'suspected malaria',
      prescription: 'artemether 20mg',
    });
    expect(profile.medicalRecord).toEqual({ allergies: 'ENC_A' });
  });

  it('FR-002 withholding keeps the non-clinical visit facts a general profile may read', async () => {
    const service = build(new UnconfiguredHealthClinicalRead());
    const profile = await service.getProfile(TENANT, STUDENT, SCOPE, ACTOR);
    expect(profile.clinicVisits[0]).toMatchObject({
      id: 'visit-1',
      status: 'observation',
      temperature: 38.4,
      return_to_class: false,
      attended_by: 'user-nurse-1',
    });
  });

  it('FR-002 a learner outside the actor school is still refused before any clinical read', async () => {
    const port = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(true),
    };
    prisma.students.findFirst.mockResolvedValue(null);
    const service = build(port);
    await expect(
      service.getProfile(
        TENANT,
        STUDENT,
        {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
        ACTOR,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(port.hasClinicalReadAuthority).not.toHaveBeenCalled();
    expect(prisma.clinic_visits.findMany).not.toHaveBeenCalled();
  });
});
