import { GdprDataService } from './gdpr-data.service';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from '../medical-records/student-medical-record-applied.select';
import { MEDICAL_PROTECTED_FIELDS } from '../medical-records/medical-records-crypto.helper';

/**
 * INV-CONTRACT-008 — `student_medical_records.encryption_version` is declared
 * in schema.prisma but does NOT exist in the applied production schema (it
 * arrives only with the still-unapplied
 * `20260817032000_w011_medical_encryption_envelopes.sql`).
 *
 * The fake below reproduces what production actually does: an UNPROJECTED read
 * makes Prisma name every declared field, Postgres answers `42703 undefined
 * column`, and Prisma raises `P2022`. So this suite does not inspect source
 * text — it fails the same way the deployed statutory export failed.
 */
const PENDING_COLUMNS = ['encryption_version'];

class PendingColumnError extends Error {
  code = 'P2022';
  constructor(column: string) {
    super(
      `The column \`student_medical_records.${column}\` does not exist in the current database.`,
    );
  }
}

function medicalFindMany(args: any) {
  const select = args?.select as Record<string, boolean> | undefined;
  // No projection → Prisma selects every field declared on the model.
  const selected = select
    ? Object.keys(select).filter((k) => select[k])
    : [
        ...Object.keys(STUDENT_MEDICAL_RECORD_APPLIED_SELECT),
        ...PENDING_COLUMNS,
      ];
  const pending = selected.find((c) => PENDING_COLUMNS.includes(c));
  if (pending) return Promise.reject(new PendingColumnError(pending));
  return Promise.resolve([
    { id: 'mr-1', student_id: 'stu-1', tenant_id: 't1', blood_group: 'O+' },
  ]);
}

/**
 * `profiles.school_id` is the same class: declared on the desired model, but
 * `applied-ddl.sql` runs `ALTER TABLE public.profiles DROP COLUMN IF EXISTS
 * school_id`, so an unprojected profile read raises P2022 too.
 */
const PROFILE_DROPPED_COLUMNS = ['school_id'];

function profilesFindFirst(args: any) {
  const select = args?.select as Record<string, boolean> | undefined;
  const selected = select
    ? Object.keys(select).filter((k) => select[k])
    : ['id', 'tenant_id', ...PROFILE_DROPPED_COLUMNS];
  const dropped = selected.find((c) => PROFILE_DROPPED_COLUMNS.includes(c));
  if (dropped) {
    return Promise.reject(
      new Error(
        `The column \`profiles.${dropped}\` does not exist in the current database.`,
      ),
    );
  }
  return Promise.resolve({ id: 'u1', full_name: 'Subject' });
}

function makePrisma() {
  const empty = { findMany: jest.fn().mockResolvedValue([]) };
  return {
    students: {
      findMany: jest.fn().mockResolvedValue([{ id: 'stu-1' }]),
    },
    profiles: { findFirst: jest.fn(profilesFindFirst) },
    student_enrollments: { ...empty },
    grades: { ...empty },
    attendance_entries: { ...empty },
    notifications: { ...empty },
    tenant_settings: { ...empty },
    parental_consents: { ...empty },
    student_medical_records: { findMany: jest.fn(medicalFindMany) },
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      // FR-015: no completed erasure holds restricted copies.
      findMany: jest.fn().mockResolvedValue([]),
    },
    clinic_visits: { count: jest.fn().mockResolvedValue(0) },
  };
}

describe('GdprDataService.requestDataExport — applied-schema medical read', () => {
  const encryption = {
    decryptRecord: jest.fn((r: Record<string, unknown>) => r),
  };

  it('completes the statutory export instead of dying on a pending column', async () => {
    const prisma = makePrisma();
    const service = new GdprDataService(prisma as any, encryption as any);

    const result = await service.requestDataExport('u1', 'json', 't1');

    expect(result.success).toBe(true);
    expect(result.data.medicalRecords).toHaveLength(1);
  });

  it('projects the medical read explicitly and never names a pending column', async () => {
    const prisma = makePrisma();
    const service = new GdprDataService(prisma as any, encryption as any);

    await service.requestDataExport('u1', 'json', 't1');

    const args = prisma.student_medical_records.findMany.mock.calls[0][0];
    expect(args.select).toBeDefined();
    for (const pending of PENDING_COLUMNS) {
      expect(Object.keys(args.select)).not.toContain(pending);
    }
    // Still tenant + subject scoped, and still keyset-paged by the helper.
    expect(args.where).toEqual({
      student_id: { in: ['stu-1'] },
      tenant_id: 't1',
    });
    expect(args.take).toBeGreaterThan(0);
    expect(args.orderBy).toEqual({ id: 'asc' });
  });

  it('projects the profile read too, and still emits the subject identity', async () => {
    const prisma = makePrisma();
    const service = new GdprDataService(prisma as any, encryption as any);

    const result = await service.requestDataExport('u1', 'json', 't1');

    const args = prisma.profiles.findFirst.mock.calls[0][0];
    expect(args.select).toBeDefined();
    for (const dropped of PROFILE_DROPPED_COLUMNS) {
      expect(Object.keys(args.select)).not.toContain(dropped);
    }
    expect(result.data.profile).toEqual(
      expect.objectContaining({ id: 'u1', full_name: 'Subject' }),
    );
  });

  it('does not truncate the subject data: every protected medical field is projected', () => {
    const projected = Object.keys(STUDENT_MEDICAL_RECORD_APPLIED_SELECT);
    // A narrower projection would silently drop child PII from a portability
    // export that reports itself complete.
    for (const field of MEDICAL_PROTECTED_FIELDS) {
      expect(projected).toContain(field);
    }
    // The cursor the completeness pager keys on must survive the projection.
    expect(projected).toContain('id');
  });
});
