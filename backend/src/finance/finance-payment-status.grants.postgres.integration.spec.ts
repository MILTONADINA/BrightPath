/**
 * Feature 19 AC-SCREENS-J076-1..3: the staff payment-status read is admitted by
 * the stored finance grant. Requires SCREENS_POSTGRES_URL (a disposable local
 * whole-migration-chain database, also set as DATABASE_URL); without it only
 * the admission case registers.
 */
import type { INestApplication } from '@nestjs/common';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { FinancePaymentsController } from './finance-payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentsQueryService } from './payments-query.service';
import {
  bearer,
  bootStaffRecordsApp,
  issueFinancePreparer,
  ownedDatabaseUrl,
  seedStaffRecordsWorld,
  type Person,
  type StaffRecordsWorld,
} from './testing/staff-records.spec-helper';

function registerAdmissionProof(): void {
  it('runs its database cases only against an owned local database', () => {
    expect(ownedDatabaseUrl).toThrow('SCREENS_POSTGRES_URL is required');
  });
}

function registerPostgresProof(): void {
  let db: PrismaService;
  let app: INestApplication;
  let world: StaffRecordsWorld;

  beforeAll(async () => {
    ownedDatabaseUrl();
    db = new PrismaService();
    await db.$connect();
    world = await seedStaffRecordsWorld(db);
    app = await bootStaffRecordsApp(
      db,
      [FinancePaymentsController],
      [PaymentsService, PaymentsQueryService],
    );
    const issued = await issueFinancePreparer(app, db, world, sign);
    expect(issued.status).toBe(201);
  });
  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
  });

  const read = (person: Person, path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', bearer(sign, world, person));

  it('AC-SCREENS-J076-1 admits the stored finance grant with no role label', async () => {
    expect(
      await db.user_roles.count({ where: { user_id: world.clerk.id } }),
    ).toBe(0);
    const res = await read(world.clerk, `/finance/payments/${world.payment}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: world.payment,
      status: 'completed',
      amount: '100',
      currency: 'KES',
      receipt_number: 'RCT-SCR-A',
    });
  });

  it('AC-SCREENS-J076-2 refuses a role label without the grant', async () => {
    const res = await read(
      world.labelled,
      `/finance/payments/${world.payment}`,
    );
    expect(res.status).toBe(403);
  });

  it('AC-SCREENS-J076-2 hides a payment of a school outside the grant', async () => {
    const res = await read(
      world.clerk,
      `/finance/payments/${world.siblingPayment}`,
    );
    expect(res.status).toBe(404);
  });

  it('AC-SCREENS-J076-3 emits BP-STATEMENT-VIEW-001 to the grant holder only', async () => {
    const held = await read(world.clerk, '/me/capabilities?surface=portal');
    expect(held.status).toBe(200);
    expect(
      held.body.items.map((i: { operation_id: string }) => i.operation_id),
    ).toEqual(['BP-STATEMENT-VIEW-001']);
    const none = await read(world.labelled, '/me/capabilities?surface=portal');
    expect(none.status).toBe(200);
    expect(none.body.items).toEqual([]);
  });
}

describe('staff payment status read (PostgreSQL)', () => {
  if (process.env.SCREENS_POSTGRES_URL) registerPostgresProof();
  else registerAdmissionProof();
});
