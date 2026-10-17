import { Prisma } from '@prisma/client';
import {
  invoiceOrganizationSql,
  invoiceOrganizationWhere,
  paymentPlanInvoiceRelationMismatchSql,
  paymentPlanOrganizationSql,
  paymentPlanOrganizationWhere,
  paymentInvoiceRelationMismatchSql,
  paymentOrganizationSql,
  paymentOrganizationWhere,
  refundOrganizationWhere,
  studentOrganizationWhere,
} from './finance-organization-scope.helper';

describe('finance organization and relation ownership predicates', () => {
  const tenantId = 'tenant-a';
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };

  it('requires the authoritative tenant at runtime as well as at compile time', () => {
    expect(() =>
      (invoiceOrganizationWhere as unknown as (scope: unknown) => unknown)(
        schoolScope,
      ),
    ).toThrow('A finance tenant id is required');
    expect(() =>
      (paymentOrganizationSql as unknown as (scope: unknown) => unknown)(
        schoolScope,
      ),
    ).toThrow('A finance tenant id is required');
  });

  it('fails closed over poisoned invoice relations even for tenant-wide roles', () => {
    const studentTenant = studentOrganizationWhere(undefined, tenantId);
    const where = invoiceOrganizationWhere(
      { tenantWide: true, organizationIds: [] },
      tenantId,
    ) as { AND: unknown[] };

    expect(where.AND).toEqual(
      expect.arrayContaining([
        { tenant_id: tenantId },
        { students: { is: studentTenant } },
        { academic_years: { is: { tenant_id: tenantId } } },
        {
          OR: [{ term_id: null }, { terms: { is: { tenant_id: tenantId } } }],
        },
        {
          OR: [
            { organization_id: null },
            { organizations: { is: { tenant_id: tenantId } } },
          ],
        },
        { invoiceItems: { none: { tenant_id: { not: tenantId } } } },
        { payments: { none: { tenant_id: { not: tenantId } } } },
      ]),
    );
  });

  it('fails closed over poisoned payment, refund, and plan relations', () => {
    const studentTenant = studentOrganizationWhere(undefined, tenantId);
    const payment = paymentOrganizationWhere(undefined, tenantId) as {
      AND: unknown[];
    };
    expect(payment.AND).toEqual(
      expect.arrayContaining([
        { tenant_id: tenantId },
        { students: { is: studentTenant } },
        {
          OR: [
            { guardian_id: null },
            { guardians: { is: { tenant_id: tenantId } } },
          ],
        },
      ]),
    );
    expect(refundOrganizationWhere(undefined, tenantId)).toEqual({
      tenant_id: tenantId,
      students: { is: studentTenant },
      payments: { is: paymentOrganizationWhere(undefined, tenantId) },
    });
    expect(paymentPlanOrganizationWhere(undefined, tenantId)).toEqual({
      tenant_id: tenantId,
      students: { is: studentTenant },
      OR: [
        { invoice_id: null },
        { invoices: { is: invoiceOrganizationWhere(undefined, tenantId) } },
      ],
    });
  });

  it('keeps school scope in addition to every tenant relation proof', () => {
    const invoice = invoiceOrganizationWhere(schoolScope, tenantId) as {
      AND: unknown[];
    };
    expect(invoice.AND).toContainEqual({
      students: {
        is: { organization_id: { in: ['school-a'] } },
      },
    });
    const payment = paymentOrganizationWhere(schoolScope, tenantId) as {
      AND: unknown[];
    };
    expect(payment.AND).toContainEqual({
      students: {
        is: { organization_id: { in: ['school-a'] } },
      },
    });
    expect(studentOrganizationWhere(schoolScope, tenantId)).toEqual({
      AND: [
        { tenant_id: tenantId },
        { organizations: { is: { tenant_id: tenantId } } },
        {
          OR: [
            { profile_id: null },
            { profiles: { is: { tenant_id: tenantId } } },
          ],
        },
        { organization_id: { in: ['school-a'] } },
      ],
    });
  });

  it('binds raw invoice and payment SQL to base and related tenant rows', () => {
    const invoiceSql = invoiceOrganizationSql(undefined, tenantId);
    const invoiceText = invoiceSql.strings.join(' ').replace(/\s+/g, ' ');
    expect(invoiceText).toContain('i.tenant_id =');
    expect(invoiceText).toContain('tenant_invoice_student.tenant_id =');
    expect(invoiceText).toContain(
      'tenant_invoice_student_organization.tenant_id =',
    );
    expect(invoiceText).toContain('tenant_invoice_year.tenant_id =');
    expect(invoiceText).toContain('tenant_invoice_term.tenant_id =');
    expect(invoiceText).toContain(
      'tenant_invoice_term.academic_year_id = i.academic_year_id',
    );
    expect(invoiceText).toContain('tenant_invoice_organization.tenant_id =');
    expect(invoiceText).toContain(
      'i.organization_id = tenant_invoice_student.organization_id',
    );
    expect(invoiceText).toContain('tenant_invoice_student_profile.tenant_id =');
    expect(invoiceText).toContain('tenant_invoice_item.tenant_id <>');
    expect(invoiceText).toContain(
      'COALESCE(integrity_money_item.quantity, 1) <= 0',
    );
    expect(invoiceText).toContain('integrity_money_item.unit_price < 0');
    expect(invoiceText).toContain('integrity_money_item.amount < 0');
    expect(invoiceText).not.toContain('integrity_money_item.unit_price <= 0');
    expect(invoiceText).not.toContain('integrity_money_item.amount <= 0');
    expect(invoiceText).toContain(
      'COALESCE(integrity_money_item.quantity, 1) * integrity_money_item.unit_price',
    );
    expect(invoiceText).toContain(
      'tenant_item_fee.academic_year_id = i.academic_year_id',
    );
    expect(invoiceText).toContain(
      'tenant_item_student.organization_id = tenant_item_fee.organization_id',
    );
    expect(invoiceText).toContain('p.id = tenant_invoice_payment.id');
    expect(invoiceText).toContain(
      'tenant_invoice_allocation.invoice_id = i.id',
    );
    expect(invoiceText).toContain('tenant_invoice_metadata_allocation');
    expect(invoiceText).toContain(
      "tenant_invoice_payment.metadata->'invoice_allocations'",
    );
    expect(invoiceText).toContain('p.student_id = i.student_id');
    expect(invoiceText).toContain('tenant_payment_guardian_link.student_id');
    expect(invoiceSql.values).toEqual(
      expect.arrayContaining([tenantId, tenantId]),
    );

    const paymentSql = paymentOrganizationSql(undefined, tenantId);
    const paymentText = paymentSql.strings.join(' ').replace(/\s+/g, ' ');
    expect(paymentText).toContain('p.tenant_id =');
    expect(paymentText).toContain('tenant_payment_student.tenant_id =');
    expect(paymentText).toContain(
      'tenant_payment_student_organization.tenant_id =',
    );
    expect(paymentText).toContain('tenant_payment_guardian.tenant_id =');
    expect(paymentText).toContain(
      'tenant_payment_guardian_link.student_id = p.student_id',
    );
    expect(paymentText).toContain(
      "jsonb_typeof(p.metadata->'invoice_allocations') = 'array'",
    );
    expect(paymentText).toContain(
      "i.id::text = integrity_allocation.value->>'invoice_id'",
    );
    expect(paymentText).toContain(
      'p.organization_id = tenant_payment_student.organization_id',
    );
    expect(paymentText).toContain('i.student_id = p.student_id');
    expect(paymentText).toContain(
      'integrity_table_allocation.tenant_id IS DISTINCT FROM',
    );
    expect(paymentText).toContain('integrity_table_allocation.amount <= 0');
    expect(paymentText).toContain(
      'integrity_table_allocation.invoice_id IS DISTINCT FROM p.invoice_id',
    );
    expect(paymentText).toContain("metadata_allocation.value->>'amount'");
    expect(paymentText).toContain(
      "jsonb_typeof(p.metadata->'invoice_allocations') = 'array' THEN p.metadata->'invoice_allocations' ELSE '[]'::jsonb END) > 0",
    );
    expect(paymentText).toContain("manual_refunded_amount') = 'string'");
    expect(paymentText).toContain("stripe_disputed_amount') = 'string'");
    expect(paymentText).toContain(
      "jsonb_typeof(p.metadata->'overpayment_allocation') = 'object'",
    );
    expect(paymentText).toContain(
      "p.metadata->'overpayment_allocation'->'invoice_id') = 'string'",
    );
    expect(paymentText).toContain('overpayment_debit_version');
    expect(paymentText).toContain('overpayment_debit(value)');
    expect(paymentText).toContain("overpayment_refund.status = 'processed'");
    expect(paymentText).toContain('overpayment_credit_note.tenant_id =');
    expect(paymentText).toContain(
      'overpayment_credit_note.student_id = p.student_id',
    );
    expect(paymentText).toContain('overpayment_credit_note.amount = CASE');
    expect(paymentText).toContain(
      'overpayment_source_credit.remaining_balance =',
    );
    expect(paymentText).toContain(
      'sum(overpayment_source_application.amount_applied)',
    );
    expect(paymentText).toContain(
      "'manual_refund_version', 'manual_refund_representation'",
    );
    expect(paymentText).toContain('overpayment_source_credit.status = CASE');
    expect(paymentText).toContain('overpayment_sibling.tenant_id =');
    expect(paymentText).toContain('overpayment_sibling.id <> p.id');
    expect(paymentText).toContain('overpayment_sibling.deleted_at IS NULL');
    expect(paymentText).toContain('sum(summed_payment_allocation.amount)');
    expect(paymentText).toContain('direct_stripe_allocation.payment_id = p.id');
    expect(paymentText).toContain(
      "upper(COALESCE(integrity_allocated_invoice.currency, ''))",
    );
    expect(paymentText).toContain('tenant_invoice_year.tenant_id =');
    expect(paymentText).toContain('tenant_payment_student_profile.tenant_id =');
    expect(paymentText).toContain('tenant_payment_organization.tenant_id =');
    expect(paymentSql.values).toEqual(
      expect.arrayContaining([tenantId, tenantId]),
    );

    const mismatchSql = paymentInvoiceRelationMismatchSql(undefined, tenantId);
    const mismatchText = mismatchSql.strings.join(' ').replace(/\s+/g, ' ');
    expect(mismatchText).toContain(
      'NOT EXISTS ( SELECT 1 FROM payments integrity_payment WHERE integrity_payment.id = p.id',
    );
    expect(mismatchText).toContain('tenant_payment_student.tenant_id =');
    expect(mismatchText).toContain('tenant_payment_guardian.tenant_id =');
    expect(mismatchText).toContain('i.student_id = p.student_id');
    expect(mismatchText).toContain('tenant_invoice_year.tenant_id =');

    const planSql = paymentPlanOrganizationSql(schoolScope, tenantId);
    const planText = planSql.strings.join(' ').replace(/\s+/g, ' ');
    expect(planText).toContain('integrity_plan_student');
    expect(planText).toContain('i.student_id = p.student_id');

    const planPoisonSql = paymentPlanInvoiceRelationMismatchSql(
      schoolScope,
      tenantId,
    );
    const planPoisonText = planPoisonSql.strings.join(' ').replace(/\s+/g, ' ');
    expect(planPoisonText).toContain(
      'NOT EXISTS ( SELECT 1 FROM students integrity_plan_student',
    );
    expect(planPoisonText).toContain('p.invoice_id IS NOT NULL');
    expect(planPoisonText).toContain(
      'AND NOT EXISTS ( SELECT 1 FROM invoices i',
    );
    expect(planPoisonText).toContain('i.student_id = p.student_id');
    expect(planPoisonText).toContain('i.tenant_id =');
  });

  it('retains organization binding in raw predicates', () => {
    const sql = invoiceOrganizationSql(schoolScope, tenantId);
    expect(sql.strings.join(' ')).toContain('scope_student.organization_id IN');
    expect(sql.values).toEqual(expect.arrayContaining([tenantId, 'school-a']));
  });

  it('admits only the exact zero-money invoice cohort', () => {
    const text = invoiceOrganizationSql(undefined, tenantId).strings.join(' ');
    expect(text).toContain('i.total_amount >= 0');
    expect(text).toContain('i.subtotal = 0');
    expect(text).toContain(
      "'draft', 'pending', 'overdue', 'paid', 'cancelled', 'refunded'",
    );
    expect(text).not.toContain('i.total_amount > 0 AND COALESCE');
  });

  it('keeps raw tenant values parameterized', () => {
    const sql: Prisma.Sql = paymentOrganizationSql(undefined, tenantId);
    expect(sql.values.every((value) => value === tenantId)).toBe(true);
  });
});
