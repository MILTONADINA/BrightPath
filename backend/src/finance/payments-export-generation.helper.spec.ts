import { paymentExportGeneration } from './payments-export-generation.helper';

describe('paymentExportGeneration', () => {
  it('fingerprints every emitted payment and relation value, including invoice id', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
        ]),
    };

    await paymentExportGeneration(tx as never, {
      tenantId: 'tenant-1',
      actorScope: undefined,
    });

    const query = tx.$queryRaw.mock.calls[0][0];
    const sql = query.strings.join('?').replace(/\s+/g, ' ');
    expect(sql).toContain(
      'p.id, p.receipt_number, p.student_id, p.invoice_id, p.guardian_id',
    );
    expect(sql).toContain('p.notes, p.metadata, p.created_at::text');
    expect(sql).toContain('p.deleted_at::text');
    expect(sql).toContain(
      'export_student.id, export_student.first_name, export_student.last_name',
    );
    expect(sql).toContain('export_profile.full_name');
    expect(sql).toContain(
      'export_invoice.id, export_invoice.tenant_id, export_invoice.invoice_number',
    );
    expect(sql).toContain('export_invoice.balance::text');
    expect(sql).toContain('FROM payments integrity_base_payment');
    expect(sql).toContain(
      'NOT EXISTS ( SELECT 1 FROM payments integrity_payment WHERE integrity_payment.id = integrity_base_payment.id',
    );
    expect(sql).toContain('tenant_payment_student.tenant_id =');
    expect(sql).toContain('tenant_payment_guardian.tenant_id =');
    expect(sql).toContain('i.student_id = p.student_id');
    expect(sql).toContain('AS poisoned_invoice_relation');
    expect(sql).toContain('ORDER BY p.created_at DESC, p.id DESC');
  });

  it('fails the complete cohort when any otherwise-valid payment points at another student invoice', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          poisoned_invoice_relation: true,
        },
      ]),
    };

    await expect(
      paymentExportGeneration(tx as never, {
        tenantId: 'tenant-1',
        actorScope: undefined,
      }),
    ).rejects.toThrow(
      'Payment invoice relation ownership could not be established',
    );
  });
});
