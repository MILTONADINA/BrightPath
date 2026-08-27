import { Prisma } from '@prisma/client';
import {
  assertFinanceCohortRelationIntegrity,
  invoiceRelationPoisonExistsSql,
  paymentRelationPoisonExistsSql,
} from './finance-relation-integrity-preflight.helper';

describe('finance base-cohort relation integrity preflight', () => {
  const tenantId = '00000000-0000-4000-8000-000000000001';

  it('proves base invoice/payment rows through complete tenant relations', () => {
    const invoice = invoiceRelationPoisonExistsSql(
      tenantId,
      Prisma.sql`AND integrity_base_invoice.student_id = ${'student-a'}::uuid`,
    );
    const payment = paymentRelationPoisonExistsSql(
      tenantId,
      Prisma.sql`AND integrity_base_payment.student_id = ${'student-a'}::uuid`,
    );
    const invoiceSql = invoice.strings.join(' ').replace(/\s+/g, ' ');
    const paymentSql = payment.strings.join(' ').replace(/\s+/g, ' ');

    expect(invoiceSql).toContain('FROM invoices integrity_base_invoice');
    expect(invoiceSql).toContain(
      'NOT EXISTS ( SELECT 1 FROM invoices integrity_invoice',
    );
    expect(invoiceSql).toContain('tenant_invoice_student.tenant_id =');
    expect(invoiceSql).toContain('tenant_invoice_year.tenant_id =');
    expect(invoiceSql).toContain('tenant_invoice_term.tenant_id =');
    expect(invoiceSql).toContain(
      'tenant_invoice_term.academic_year_id = i.academic_year_id',
    );
    expect(invoiceSql).toContain(
      'i.organization_id = tenant_invoice_student.organization_id',
    );
    expect(invoiceSql).toContain('tenant_invoice_item.tenant_id <>');
    expect(paymentSql).toContain('FROM payments integrity_base_payment');
    expect(paymentSql).toContain(
      'NOT EXISTS ( SELECT 1 FROM payments integrity_payment',
    );
    expect(paymentSql).toContain('tenant_payment_student.tenant_id =');
    expect(paymentSql).toContain('tenant_payment_organization.tenant_id =');
    expect(paymentSql).toContain('tenant_payment_guardian.tenant_id =');
    expect(paymentSql).toContain(
      'tenant_payment_guardian_link.student_id = p.student_id',
    );
    expect(paymentSql).toContain(
      "i.id::text = integrity_allocation.value->>'invoice_id'",
    );
    expect(paymentSql).toContain(
      'p.organization_id = tenant_payment_student.organization_id',
    );
    expect(paymentSql).toContain('i.student_id = p.student_id');
  });

  it('narrows poison detection to the exact organization-scoped actor cohort', () => {
    const actorScope = {
      tenantWide: false as const,
      organizationIds: ['00000000-0000-4000-8000-000000000201'],
    };
    const invoice = invoiceRelationPoisonExistsSql(
      tenantId,
      Prisma.empty,
      actorScope,
    );
    const payment = paymentRelationPoisonExistsSql(
      tenantId,
      Prisma.empty,
      actorScope,
    );
    const invoiceSql = invoice.strings.join(' ').replace(/\s+/g, ' ');
    const paymentSql = payment.strings.join(' ').replace(/\s+/g, ' ');

    expect(invoiceSql).toContain(
      'scope_student.id = integrity_base_invoice.student_id',
    );
    expect(paymentSql).toContain(
      'scope_student.id = integrity_base_payment.student_id',
    );
    expect(invoiceSql).toContain('scope_student.organization_id IN');
    expect(paymentSql).toContain('scope_student.organization_id IN');
    expect(invoice.values).toContain(actorScope.organizationIds[0]);
    expect(payment.values).toContain(actorScope.organizationIds[0]);
  });

  it('keeps tenant-wide poison detection tenant-wide', () => {
    const sql = invoiceRelationPoisonExistsSql(tenantId)
      .strings.join(' ')
      .replace(/\s+/g, ' ');
    expect(sql).not.toContain('scope_student.organization_id IN');
  });

  it.each([
    ['missing/cross-tenant invoice relation', true, false],
    ['missing/cross-tenant payment relation', false, true],
  ])('fails closed on a %s', async (_label, invoicePoison, paymentPoison) => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: invoicePoison,
          poisoned_payment_relation: paymentPoison,
        },
      ]),
    };

    await expect(
      assertFinanceCohortRelationIntegrity(tx as never, {
        tenantId,
        context: 'Finance export',
        invoiceFilter: Prisma.empty,
        paymentFilter: Prisma.empty,
      }),
    ).rejects.toThrow(
      'Finance export relation ownership could not be established',
    );
  });

  it('reuses each caller filter only under the alias it was authored for', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]),
    };

    await assertFinanceCohortRelationIntegrity(tx as never, {
      tenantId,
      context: 'Exact writer guard',
      invoiceFilter: Prisma.sql`AND integrity_base_invoice.id = ${'00000000-0000-4000-8000-000000000101'}::uuid`,
      paymentFilter: Prisma.sql`AND integrity_base_payment.id = ${'00000000-0000-4000-8000-000000000102'}::uuid`,
    });

    const query = tx.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    const text = query.strings.join(' ').replace(/\s+/g, ' ');
    expect(text.match(/FROM invoices integrity_base_invoice/g)).toHaveLength(2);
    expect(text.match(/FROM payments integrity_base_payment/g)).toHaveLength(2);
    expect(text).not.toContain('integrity_money_invoice');
    expect(text).not.toContain('integrity_money_payment');
  });
});
