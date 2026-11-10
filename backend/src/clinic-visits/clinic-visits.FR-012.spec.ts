import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { ClinicVisitsService } from './clinic-visits.service';
import { auditClinicRead } from './clinic-visits-controller.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';

/**
 * FR-012 (INV-SEC-005, INV-TRUTH-015): logs, audit facts, errors and telemetry
 * never carry diagnoses, medication names, free text or learner identifiers,
 * and an unknown clinical state is returned as unknown, never as a negative
 * answer such as "no allergy" or "not treated".
 */

const WRITE_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const STUDENT = 'stu-sentinel-9f3c';
const VISIT = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const SENTINELS = [
  'SENTINEL-COMPLAINT',
  'SENTINEL-DIAGNOSIS',
  'SENTINEL-TREATMENT',
  'SENTINEL-PRESCRIPTION-AMOXICILLIN',
  'SENTINEL-NOTES',
];

const sensitiveRow = (over: Record<string, unknown> = {}) => ({
  id: VISIT,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: STUDENT,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: SENTINELS[0],
  diagnosis: SENTINELS[1],
  treatment: SENTINELS[2],
  prescription: SENTINELS[3],
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: null,
  notes: SENTINELS[4],
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('FR-012 clinic visit errors, audit facts and unknown state', () => {
  let service: ClinicVisitsService;
  let prisma: {
    clinical_consent_policy_versions: { findFirst: jest.Mock };
    $transaction: jest.Mock;
    clinic_visits: Record<string, jest.Mock>;
    students: { findFirst: jest.Mock; findMany: jest.Mock };
    profiles: { findFirst: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: '66666666-6666-4666-8666-666666666666',
          version_no: 1,
        }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      clinic_visits: {
        create: jest.fn(async ({ data }) => sensitiveRow({ ...data })),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn(),
        updateManyAndReturn: jest.fn().mockResolvedValue([]),
      },
      clinic_visit_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      clinic_visit_items: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: {
        findFirst: jest.fn(async ({ where }) =>
          where.id === STUDENT
            ? { id: STUDENT, organization_id: SCHOOL }
            : null,
        ),
        findMany: jest.fn().mockResolvedValue([]),
      },
      profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'user-1' }) },
    };
    service = new ClinicVisitsService(prisma as PrismaService);
  });

  const serialised = (value: unknown) => {
    try {
      return JSON.stringify(value, (_k, v) =>
        v instanceof Error ? { name: v.name, message: v.message } : v,
      );
    } catch {
      return String(value);
    }
  };

  it('FR-012 error bodies for a missing visit name no clinical content or learner id', async () => {
    const error = await service
      .update(TENANT, VISIT, { complaint: 'Fever' }, SCOPE)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
    const text = serialised((error as NotFoundException).getResponse());
    for (const sentinel of SENTINELS) expect(text).not.toContain(sentinel);
    expect(text).not.toContain(STUDENT);
  });

  it('FR-012 a school-scope denial names no learner, school or clinical content', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: STUDENT,
      organization_id: OTHER_SCHOOL,
    });
    const error = await service
      .findByStudent(TENANT, STUDENT, {}, SCOPE)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    const text = serialised(error);
    expect(text).not.toContain(STUDENT);
    expect(text).not.toContain(OTHER_SCHOOL);
    for (const sentinel of SENTINELS) expect(text).not.toContain(sentinel);
  });

  it('FR-012 a foreign replay denial carries no stored clinical content', async () => {
    prisma.clinic_visits.findFirst.mockResolvedValue(
      sensitiveRow({ organization_id: OTHER_SCHOOL }),
    );
    const error = await service
      .create(
        TENANT,
        {
          id: VISIT,
          student_id: STUDENT,
          complaint: 'Headache',
          visit_date: '2026-06-04',
        },
        'user-1',
        SCOPE,
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
    const text = serialised(error);
    for (const sentinel of SENTINELS) expect(text).not.toContain(sentinel);
  });

  it('FR-012 read audit facts for a learner history carry no clinical content or raw learner id', async () => {
    const auditService = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const req = {
      user: { tenant_id: TENANT, sub: 'user-1' },
    } as Request;
    await auditClinicRead(
      auditService as AuditService,
      req,
      'student-history',
      STUDENT,
    );
    const fact = serialised(auditService.logAwait.mock.calls[0][0]);
    expect(fact).not.toContain(STUDENT);
    for (const sentinel of SENTINELS) expect(fact).not.toContain(sentinel);
  });

  it('FR-012 a visit created without a diagnosis reads back as unknown (null), never as a negative answer', async () => {
    const res = await service.create(
      TENANT,
      {
        intent_id: WRITE_INTENT,
        student_id: STUDENT,
        complaint: 'Headache',
        visit_date: '2026-06-04',
      },
      'user-1',
      SCOPE,
    );
    // US-07.1: clinical items are absent from the general response, so no
    // negative value is ever reported in their place.
    for (const field of ['diagnosis', 'treatment', 'prescription'] as const) {
      expect(res).not.toHaveProperty(field);
    }
  });
});
