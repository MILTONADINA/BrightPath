import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ManualInvoiceSettlementDto } from './fee-policy-invoice.dto';

const VALID = {
  amount: '100.00',
  payment_method: 'bank_transfer',
  student_id: '81818181-8181-4818-8818-818181818181',
  currency: 'KES',
  receipt_or_bank_reference: 'BANK-REF-88231',
  captured_date: '2026-11-09',
  evidence_reference: 'DEPOSIT-SLIP-0457',
};

async function failingProperties(overrides: Record<string, unknown>) {
  const errors = await validate(
    plainToInstance(ManualInvoiceSettlementDto, { ...VALID, ...overrides }),
  );
  return errors.map((error) => error.property);
}

describe('ManualInvoiceSettlementDto evidence fields (BP-FIN-MANUAL-SETTLEMENT-001)', () => {
  it('accepts a complete settlement command', async () => {
    expect(await failingProperties({})).toEqual([]);
  });

  it('requires the receipt or bank reference, the captured date and the evidence', async () => {
    expect(
      await failingProperties({ receipt_or_bank_reference: undefined }),
    ).toContain('receipt_or_bank_reference');
    expect(await failingProperties({ captured_date: undefined })).toContain(
      'captured_date',
    );
    expect(
      await failingProperties({ evidence_reference: undefined }),
    ).toContain('evidence_reference');
  });

  it('rejects a reference with spaces or a captured date that is not YYYY-MM-DD', async () => {
    expect(
      await failingProperties({ receipt_or_bank_reference: 'BANK REF 1' }),
    ).toContain('receipt_or_bank_reference');
    expect(await failingProperties({ captured_date: '09/11/2026' })).toContain(
      'captured_date',
    );
  });
});
