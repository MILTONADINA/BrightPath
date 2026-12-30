jest.mock('./finance-relation-integrity-preflight.helper', () => ({
  assertFinanceCohortRelationIntegrity: jest.fn(() => 'checked'),
}));

import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import {
  assertReconciliationInvoiceCandidateIntegrity,
  assertReconciliationPaymentRelationIntegrity,
} from './reconciliation-relation-integrity.helper';

describe('reconciliation relation integrity', () => {
  it('asks the cohort check for one completed payment with no invoice', () => {
    const tx = { tag: 'tx' };
    expect(
      assertReconciliationPaymentRelationIntegrity(
        tx as never,
        'tenant-1',
        'pay-1',
      ),
    ).toBe('checked');
    expect(assertFinanceCohortRelationIntegrity).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 'tenant-1',
        context: 'Reconciliation payment',
      }),
    );
  });

  it('scopes invoice candidates to the payment student and currency', () => {
    const tx = { tag: 'tx' };
    expect(
      assertReconciliationInvoiceCandidateIntegrity(tx as never, {
        tenant_id: 'tenant-1',
        student_id: 'stu-1',
        currency: 'KES',
      }),
    ).toBe('checked');
    expect(assertFinanceCohortRelationIntegrity).toHaveBeenLastCalledWith(
      tx,
      expect.objectContaining({
        tenantId: 'tenant-1',
        context: 'Reconciliation invoice candidates',
      }),
    );
  });
});
