import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { upsertClinicVisit } from './sync-clinic.runner';

type Visit = {
  id: string;
  tenant_id: string;
  student_id: string;
  complaint: string;
  diagnosis: string;
  treatment: string;
  notes: string;
  updated_at: Date;
};

describe('clinic create replay safety', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const USER = '22222222-2222-4222-8222-222222222222';
  const STUDENT = '33333333-3333-4333-8333-333333333333';
  const VISIT = '44444444-4444-4444-8444-444444444444';

  function statefulPrisma() {
    const rows: Visit[] = [];
    const find = (where: Record<string, unknown>) =>
      rows.find(
        (row) =>
          row.id === where.id &&
          (where.tenant_id === undefined || row.tenant_id === where.tenant_id),
      );
    const visits = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const row = find(where);
          return row ? { ...row } : null;
        },
      ),
      create: jest.fn(async ({ data }: { data: Visit }) => {
        const row = {
          ...data,
          updated_at: new Date('2026-08-14T08:00:00.000Z'),
        };
        rows.push(row);
        return { ...row };
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Partial<Visit>;
        }) => {
          const row = find(where);
          if (!row) throw new Error('clinic visit not found');
          Object.assign(row, data);
          return { ...row };
        },
      ),
      updateManyAndReturn: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Partial<Visit>;
        }) => {
          const row = find(where);
          if (
            !row ||
            (where.updated_at instanceof Date &&
              row.updated_at.getTime() !== where.updated_at.getTime())
          ) {
            return [];
          }
          Object.assign(row, data);
          return [{ ...row }];
        },
      ),
    };
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      clinic_visits: visits,
    } as unknown as PrismaService;
    return { prisma, visits, rows };
  }

  const createPayload = (): SyncPushClinicVisitDto =>
    ({
      id: VISIT,
      student_id: STUDENT,
      complaint: 'STALE-CREATE-COMPLAINT',
      visit_date: '2026-06-04',
      diagnosis: 'STALE-CREATE-DIAGNOSIS',
      treatment: 'STALE-CREATE-TREATMENT',
      notes: 'STALE-CREATE-NOTES',
      status: 'observation',
    }) as SyncPushClinicVisitDto;

  const run = (prisma: PrismaService, dto: SyncPushClinicVisitDto) =>
    upsertClinicVisit(
      prisma,
      { log: jest.fn() } as unknown as AuditService,
      dto,
      USER,
      TENANT,
    );

  it('keeps a newer medical correction when the response-lost CREATE replays', async () => {
    const db = statefulPrisma();
    const first = await run(db.prisma, createPayload());
    expect(first.created).toBe(true);
    expect(db.rows).toHaveLength(1);

    const correctedAt = new Date('2026-08-14T08:15:00.000Z');
    Object.assign(db.rows[0], {
      complaint: 'NURSE-CORRECTED-COMPLAINT',
      diagnosis: 'NURSE-CORRECTED-DIAGNOSIS',
      treatment: 'NURSE-CORRECTED-TREATMENT',
      notes: 'NURSE-CORRECTED-NOTES',
      updated_at: correctedAt,
    });
    db.visits.update.mockClear();

    const replay = await run(db.prisma, createPayload());

    expect(replay).toEqual({
      success: true,
      id: VISIT,
      server_updated_at: correctedAt.toISOString(),
      created: false,
    });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({
      complaint: 'NURSE-CORRECTED-COMPLAINT',
      diagnosis: 'NURSE-CORRECTED-DIAGNOSIS',
      treatment: 'NURSE-CORRECTED-TREATMENT',
      notes: 'NURSE-CORRECTED-NOTES',
      updated_at: correctedAt,
    });
    expect(db.visits.update).not.toHaveBeenCalled();
  });

  it('still creates a new offline visit with its captured medical content', async () => {
    const db = statefulPrisma();

    const created = await run(db.prisma, createPayload());

    expect(created).toMatchObject({ id: VISIT, created: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT,
      complaint: 'STALE-CREATE-COMPLAINT',
      diagnosis: 'STALE-CREATE-DIAGNOSIS',
      treatment: 'STALE-CREATE-TREATMENT',
      notes: 'STALE-CREATE-NOTES',
    });
  });

  it('still applies legitimate based edits sequentially', async () => {
    const db = statefulPrisma();
    const created = await run(db.prisma, createPayload());

    const firstEdit = await run(db.prisma, {
      ...createPayload(),
      diagnosis: 'FIRST-EDIT-DIAGNOSIS',
      treatment: 'FIRST-EDIT-TREATMENT',
      _base_updated_at: created.server_updated_at,
    });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({
      diagnosis: 'FIRST-EDIT-DIAGNOSIS',
      treatment: 'FIRST-EDIT-TREATMENT',
    });

    const secondEdit = await run(db.prisma, {
      ...createPayload(),
      diagnosis: 'SECOND-EDIT-DIAGNOSIS',
      treatment: 'SECOND-EDIT-TREATMENT',
      _base_updated_at: firstEdit.server_updated_at,
    });
    expect(secondEdit.created).toBe(false);
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({
      diagnosis: 'SECOND-EDIT-DIAGNOSIS',
      treatment: 'SECOND-EDIT-TREATMENT',
    });
  });
});
