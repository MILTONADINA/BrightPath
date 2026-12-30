/**
 * Feature 19 AC-SCREENS-J080-1..2: the invoice report data read is admitted by
 * the stored finance grant. Requires SCREENS_POSTGRES_URL (a disposable local
 * whole-migration-chain database, also set as DATABASE_URL); without it only
 * the admission case registers.
 */
import type { INestApplication } from '@nestjs/common';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceInvoiceOpsController } from './finance-invoice-ops.controller';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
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
      [FinanceInvoiceOpsController],
      [FinanceInvoiceOpsService],
    );
    const issued = await issueFinancePreparer(app, db, world, sign);
    expect(issued.status).toBe(201);
  });
  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
  });

  const read = (person: Person, invoice: string) =>
    request(app.getHttpServer())
      .get(`/finance/invoices/${invoice}/pdf-data`)
      .set('Authorization', bearer(sign, world, person));

  it('AC-SCREENS-J080-1 answers the invoice data to the stored finance grant', async () => {
    const res = await read(world.clerk, world.invoice);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: world.invoice,
      invoice_number: 'INV-SCR-A',
      currency: 'KES',
      total_amount: '500',
      amount_paid: '100',
      balance: '400',
      students: { admission_number: 'SCR-A' },
      invoiceItems: [{ description: 'Tuition term 3', amount: '500' }],
    });
  });

  it('AC-SCREENS-J080-2 refuses a role label without the grant', async () => {
    const res = await read(world.labelled, world.invoice);
    expect(res.status).toBe(403);
  });

  it('AC-SCREENS-J080-2 answers no data for a school outside the grant', async () => {
    const res = await read(world.clerk, world.siblingInvoice);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({});
    expect(res.text).toBe('');
  });
}

describe('invoice report data read (PostgreSQL)', () => {
  if (process.env.SCREENS_POSTGRES_URL) registerPostgresProof();
  else registerAdmissionProof();
});
