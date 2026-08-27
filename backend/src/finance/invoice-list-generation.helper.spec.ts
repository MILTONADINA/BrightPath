import { invoiceListGeneration } from './invoice-list-generation.helper';

describe('invoiceListGeneration', () => {
  it('fingerprints every emitted invoice, relation, and nested-item value', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
        ]),
    };

    await invoiceListGeneration(tx as never, {
      tenantId: 'tenant-1',
      studentId: 'student-1',
      status: 'pending,overdue',
      termId: 'term-1',
      issueDate: {
        gte: new Date('2026-01-01T00:00:00.000Z'),
        lte: new Date('2026-03-31T00:00:00.000Z'),
      },
    });

    const query = tx.$queryRaw.mock.calls[0][0];
    const sql = query.strings.join('?').replace(/\s+/g, ' ');
    expect(sql).toContain(
      'i.id, i.tenant_id, i.invoice_number, i.student_id, i.academic_year_id',
    );
    expect(sql).toContain(
      'i.subtotal::text, i.discount_amount::text, i.total_amount::text',
    );
    expect(sql).toContain(
      'i.created_by, i.created_at::text, i.updated_at::text',
    );
    expect(sql).toContain(
      'list_student.id, list_student.first_name, list_student.last_name',
    );
    expect(sql).toContain('list_term.id, list_term.name');
    expect(sql).toContain('list_year.id, list_year.name');
    expect(sql).toContain(
      'item.id, item.tenant_id, item.invoice_id, item.fee_structure_id',
    );
    expect(sql).toContain(
      'item.description, COALESCE(item.quantity, 1), item.unit_price::text, item.amount::text, item.created_at::text',
    );
    expect(sql).not.toContain('item.updated_at');
    expect(sql).toContain('ORDER BY item.id');
    expect(sql).toContain('ORDER BY i.created_at DESC, i.id DESC');
    expect(sql).toContain('FROM invoices integrity_base_invoice');
    expect(sql).toContain(
      'NOT EXISTS ( SELECT 1 FROM invoices integrity_invoice',
    );
    expect(sql).toContain('AS poisoned_relation');
    expect(query.values).toEqual(
      expect.arrayContaining([
        'tenant-1',
        'student-1',
        'pending',
        'overdue',
        'term-1',
      ]),
    );
  });

  it('fails the full cohort when a missing/cross-tenant relation is poisoned', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          poisoned_relation: true,
        },
      ]),
    };

    await expect(
      invoiceListGeneration(tx as never, { tenantId: 'tenant-1' }),
    ).rejects.toThrow(
      'Invoice list relation ownership could not be established',
    );
  });
});
