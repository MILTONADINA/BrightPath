/**
 * Feature 19 AC-SCREENS-ENTRY-1..3: the two published reads behind the way in
 * to the staff payment status and invoice report screens. Requires
 * SCREENS_POSTGRES_URL (a disposable local whole-migration-chain database, also
 * set as DATABASE_URL); without it only the admission case registers.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import {
  bearer,
  bootStaffRecordsApp,
  issueFinancePreparer,
  ownedDatabaseUrl,
  seedPerson,
  seedStaffRecordsWorld,
  type Person,
  type StaffRecordsWorld,
} from './testing/staff-records.spec-helper';

const LIST = '/finance/students/list-for-statements';

interface ListPage {
  data: { id: string }[];
  meta: { hasMore: boolean; nextCursor: string | null };
}

function registerAdmissionProof(): void {
  it('runs its database cases only against an owned local database', () => {
    expect(ownedDatabaseUrl).toThrow('SCREENS_POSTGRES_URL is required');
  });
}

function registerPostgresProof(): void {
  let db: PrismaService;
  let app: INestApplication;
  let world: StaffRecordsWorld;
  let other: StaffRecordsWorld;
  /** No role label and no grant. */
  let nobody: Person;
  let learners: { school: string[]; sibling: string; foreign: string };

  const learnerOf = async (invoice: string) =>
    (await db.invoices.findUniqueOrThrow({ where: { id: invoice } }))
      .student_id as string;

  beforeAll(async () => {
    ownedDatabaseUrl();
    db = new PrismaService();
    await db.$connect();
    world = await seedStaffRecordsWorld(db);
    other = await seedStaffRecordsWorld(db);
    nobody = await seedPerson(db, world.tenant, world.school);
    const second = await db.students.create({
      data: {
        tenant_id: world.tenant,
        organization_id: world.school,
        admission_number: 'SCR-A2',
        first_name: 'Synthetic',
        last_name: 'Learner A2',
      },
    });
    learners = {
      school: [await learnerOf(world.invoice), second.id],
      sibling: await learnerOf(world.siblingInvoice),
      foreign: await learnerOf(other.invoice),
    };
    app = await bootStaffRecordsApp(
      db,
      [FinanceStudentsController],
      [FinanceStudentsService],
    );
    const issued = await issueFinancePreparer(app, db, world);
    expect(issued.status).toBe(201);
  });
  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
  });

  const read = (person: Person, path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', bearer(world, person));

  it('AC-SCREENS-ENTRY-1 pages only the granted school learners to the stored grant', async () => {
    expect(
      await db.user_roles.count({ where: { user_id: world.clerk.id } }),
    ).toBe(0);
    const first = await read(world.clerk, `${LIST}?limit=1`);
    expect(first.status).toBe(200);
    const page = first.body as ListPage;
    expect(page.data).toHaveLength(1);
    expect(page.meta.hasMore).toBe(true);
    const next = await read(
      world.clerk,
      `${LIST}?limit=1&after=${encodeURIComponent(page.meta.nextCursor ?? '')}`,
    );
    expect(next.status).toBe(200);
    const last = next.body as ListPage;
    expect(last.meta.hasMore).toBe(false);
    expect([...page.data, ...last.data].map((row) => row.id).sort()).toEqual(
      [...learners.school].sort(),
    );
  });

  it('AC-SCREENS-ENTRY-1 refuses no grant, a role label, a sibling school and another tenant', async () => {
    expect((await read(nobody, LIST)).status).toBe(403);
    expect((await read(world.labelled, LIST)).status).toBe(403);
    expect(
      (await read(world.clerk, `${LIST}?school_id=${world.sibling}`)).status,
    ).toBe(404);
    expect(
      (await read(world.clerk, `${LIST}?school_id=${other.school}`)).status,
    ).toBe(404);
  });

  const statement = (studentId: string) =>
    `/finance/students/${studentId}/statement`;

  it('AC-SCREENS-ENTRY-2 answers the learner invoices and payments with exact money', async () => {
    const res = await read(world.clerk, statement(learners.school[0]));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      data: {
        invoices: [
          { id: world.invoice, total_amount: '500.00', currency: 'KES' },
        ],
        payments: [{ id: world.payment, amount: '100.00', currency: 'KES' }],
      },
    });
  });

  it('AC-SCREENS-ENTRY-2 refuses no grant and a label, and hides a sibling or foreign learner', async () => {
    const own = statement(learners.school[0]);
    expect((await read(nobody, own)).status).toBe(403);
    expect((await read(world.labelled, own)).status).toBe(403);
    expect((await read(world.clerk, statement(learners.sibling))).status).toBe(
      404,
    );
    expect((await read(world.clerk, statement(learners.foreign))).status).toBe(
      404,
    );
  });

  it('AC-SCREENS-ENTRY-3 emits the id the sidebar entry asks for to the grant holder only', async () => {
    const held = await read(world.clerk, '/me/capabilities?surface=portal');
    expect(
      held.body.items.map((i: { operation_id: string }) => i.operation_id),
    ).toEqual(['BP-STATEMENT-VIEW-001']);
    const none = await read(nobody, '/me/capabilities?surface=portal');
    expect(none.status).toBe(200);
    expect(none.body.items).toEqual([]);
  });
}

describe('staff finance records way in (PostgreSQL)', () => {
  if (process.env.SCREENS_POSTGRES_URL) registerPostgresProof();
  else registerAdmissionProof();
});
