import { ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClinicVisitsService } from '../clinic-visits/clinic-visits.service';
import { HealthProfileService } from '../health/health-profile.service';
import {
  UnconfiguredHealthClinicalRead,
  type HealthClinicalReadPort,
} from '../health/health-clinical-read.port';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from './encryption.service';

/**
 * BPA-CLINICAL US-07.1 (BP-CLINICAL-CARE-BOUNDARY-001, FR-001): a general
 * learner profile and a clinic visit response never reveal a diagnosis or
 * prescription; the clinical items are written only inside the visit's own
 * tenant and school; and an out-of-school write changes nothing.
 *
 * The fake below applies Prisma-style `where` filters to in-memory rows, so the
 * real service and profile code run unchanged.
 */
const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const STUDENT_A = 'stu-a';
const STUDENT_B = 'stu-b';
const ACTOR = 'user-1';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const DX = 'SENTINEL-DIAGNOSIS-7731';
const RX = 'SENTINEL-PRESCRIPTION-AMOXICILLIN';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want !== null && typeof want === 'object' && 'in' in want) {
      return (want as { in: unknown[] }).in.includes(row[key]);
    }
    if (want === null) return row[key] == null;
    return row[key] === want;
  });
}

function fakePrisma() {
  const visits: Row[] = [];
  const items: Row[] = [];
  const students: Row[] = [
    { id: STUDENT_A, tenant_id: TENANT, organization_id: SCHOOL_A },
    { id: STUDENT_B, tenant_id: TENANT, organization_id: SCHOOL_B },
  ];
  const itemWrites: Where[] = [];
  const update = (rows: Row[], where: Where, data: Row) =>
    rows.filter((r) => matches(r, where)).map((r) => Object.assign(r, data));
  const prisma = {
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          students.find((s) => matches(s, where)) ?? null,
      ),
    },
    clinic_visits: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: randomUUID(),
          version_no: 1,
          deleted_at: null,
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        visits.push(row);
        return row;
      }),
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          visits.find((v) => matches(v, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        visits.filter((v) => matches(v, where)),
      ),
      updateManyAndReturn: jest.fn(
        async ({ where, data }: { where: Where; data: Row }) =>
          update(visits, where, data),
      ),
    },
    clinic_visit_items: {
      updateMany: jest.fn(
        async ({ where, data }: { where: Where; data: Row }) => {
          itemWrites.push(where);
          return { count: update(items, where, data).length };
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        items.push({ ...data });
        return data;
      }),
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        items.filter((i) => matches(i, where)),
      ),
    },
    immunization_records: { findMany: jest.fn(async () => []) },
    student_medical_records: { findFirst: jest.fn(async () => null) },
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
  };
  return { prisma, visits, items, itemWrites };
}

const visitInput = (over: Record<string, unknown> = {}) => ({
  student_id: STUDENT_A,
  complaint: 'Headache',
  visit_date: '2026-06-04',
  diagnosis: DX,
  prescription: RX,
  ...over,
});

describe('BPA-CLINICAL US-07.1 care boundary', () => {
  let fake: ReturnType<typeof fakePrisma>;
  let visits: ClinicVisitsService;

  beforeEach(() => {
    fake = fakePrisma();
    visits = new ClinicVisitsService(fake.prisma as unknown as PrismaService);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: a clinic visit response never carries the diagnosis or prescription', async () => {
    const res = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    expect(res).not.toHaveProperty('diagnosis');
    expect(res).not.toHaveProperty('prescription');
    expect(JSON.stringify(res)).not.toContain(DX);
    expect(JSON.stringify(res)).not.toContain(RX);
    // The content is stored as clinical items, not on the visit row.
    expect(fake.visits[0]).not.toHaveProperty('diagnosis');
    expect(fake.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          visit_id: res.id,
          kind: 'diagnosis',
          content: DX,
        }),
        expect.objectContaining({ kind: 'prescription', content: RX }),
      ]),
    );
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: a general learner profile reads the visit without diagnosis or prescription', async () => {
    const res = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    const health = new HealthProfileService(
      fake.prisma as unknown as PrismaService,
      { decrypt: (v: string) => v } as unknown as EncryptionService,
      new UnconfiguredHealthClinicalRead(),
    );
    const profile = await health.getProfile(TENANT, STUDENT_A, SCOPE_A, ACTOR);
    expect(res.id).toBeDefined();
    expect(profile.clinicVisits).toHaveLength(1);
    expect(profile.clinicVisits[0]).not.toHaveProperty('diagnosis', DX);
    expect(JSON.stringify(profile)).not.toContain(DX);
    expect(JSON.stringify(profile)).not.toContain(RX);
    expect(profile.clinical_content_withheld).toBe(true);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: the clinical read capability alone returns the diagnosis and prescription', async () => {
    await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    const granted: HealthClinicalReadPort = {
      hasClinicalReadAuthority: jest.fn().mockResolvedValue(true),
    };
    const health = new HealthProfileService(
      fake.prisma as unknown as PrismaService,
      { decrypt: (v: string) => v } as unknown as EncryptionService,
      granted,
    );
    const profile = await health.getProfile(TENANT, STUDENT_A, SCOPE_A, ACTOR);
    expect(profile.clinicVisits[0]).toMatchObject({
      diagnosis: DX,
      prescription: RX,
    });
    expect(profile.clinical_content_withheld).toBe(false);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: an update writes items under the visit tenant and school, and leaves items alone when no clinical field is sent', async () => {
    const created = await visits.create(TENANT, visitInput(), ACTOR, SCOPE_A);
    fake.itemWrites.length = 0;
    await visits.update(
      TENANT,
      created.id,
      { diagnosis: 'SENTINEL-DIAGNOSIS-REVISED' },
      SCOPE_A,
    );
    expect(fake.itemWrites).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        visit_id: created.id,
        kind: 'diagnosis',
      }),
    ]);
    expect(fake.items.find((i) => i.kind === 'diagnosis')?.content).toBe(
      'SENTINEL-DIAGNOSIS-REVISED',
    );
    fake.itemWrites.length = 0;
    await visits.update(TENANT, created.id, { complaint: 'Nausea' }, SCOPE_A);
    expect(fake.itemWrites).toEqual([]);
  });

  it('BPA-CLINICAL US-07.1 BP-CLINICAL-CARE-BOUNDARY-AC-001: a learner outside the actor school is refused and no item is written', async () => {
    const before = fake.items.length;
    await expect(
      visits.create(
        TENANT,
        visitInput({ student_id: STUDENT_B }),
        ACTOR,
        SCOPE_A,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.visits).toHaveLength(0);
    expect(fake.items).toHaveLength(before);
  });
});
