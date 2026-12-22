import request from 'supertest';
import { asPrisma } from '../common/testing/in-memory-where';
import { InvoicesQueryService } from './invoices-query.service';
import { PaymentsQueryService } from './payments-query.service';
import { FeeStructuresService } from './fee-structures.service';
import {
  ACTOR,
  TENANT,
  SCHOOL,
  invoiceFindingsHarness,
  invoiceId,
} from './finance-invoice-findings.spec-helper';

describe('R3-money-02 opaque finance detail reads', () => {
  let h: Awaited<ReturnType<typeof invoiceFindingsHarness>>;
  beforeAll(async () => {
    h = await invoiceFindingsHarness();
  });
  afterAll(() => h.app.close());

  it.each(['invoices', 'payments', 'fee-structures'])(
    'R3-money-02 %s returns the same 404 for foreign, sibling, deleted and absent ids',
    async (resource) => {
      const read = (id: string) =>
        request(h.app.getHttpServer()).get(`/finance/${resource}/${id}`);
      const missing = await read(invoiceId(999));
      expect(missing.status).toBe(404);
      for (const row of [h.foreign, h.sibling, h.deleted]) {
        const result = await read(row.id);
        expect(result.status).toBe(404);
        expect(result.body).toEqual(missing.body);
        expect(JSON.stringify(result.body)).not.toContain(row.id);
      }
      const own = await read(h.rows[0].id);
      expect(own.status).toBe(200);
      expect(own.body.data.id).toBe(h.rows[0].id);
    },
  );

  it('retains tenant, school and deletion predicates on the invoice lookup', async () => {
    await request(h.app.getHttpServer()).get(
      `/finance/invoices/${h.rows[0].id}`,
    );
    expect(h.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          deleted_at: null,
          AND: expect.any(Array),
        }),
      }),
    );
  });

  it('missing profile or tenant never queries a detail table or returns success-null', async () => {
    const db = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      invoices: { findFirst: jest.fn() },
      payments: { findFirst: jest.fn() },
      fee_structures: { findFirst: jest.fn() },
    };
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const services = [
      new InvoicesQueryService(asPrisma(db)),
      new PaymentsQueryService(asPrisma(db)),
      new FeeStructuresService(asPrisma(db)),
    ];
    for (const service of services) {
      await expect(
        service.findOne(ACTOR, invoiceId(1), scope),
      ).rejects.toMatchObject({
        status: 404,
      });
      db.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      await expect(
        service.findOne(ACTOR, invoiceId(1), scope),
      ).rejects.toMatchObject({
        status: 404,
      });
    }
    expect(db.invoices.findFirst).not.toHaveBeenCalled();
    expect(db.payments.findFirst).not.toHaveBeenCalled();
    expect(db.fee_structures.findFirst).not.toHaveBeenCalled();
  });
});
