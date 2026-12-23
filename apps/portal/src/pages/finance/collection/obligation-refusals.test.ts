import { describe, expect, it } from 'vitest';
import { obligationItemText } from './obligation-refusals';
import type { ObligationBatchItem } from './collection-types';

const refused = (refusal_reason: string): ObligationBatchItem => ({
  id: 'item-1',
  sequence: 1,
  item_intent_id: 'intent-1',
  student_id: 'student-1',
  outcome: 'refused',
  refusal_reason,
  payer_ref: null,
  invoice_id: null,
  amount: null,
  currency: null,
});

describe('obligation refusal text', () => {
  it('AC10 says a withdrawn learner still has an enrolled old record', () => {
    expect(
      obligationItemText(refused('withdrawn_membership_old_row_enrolled')),
    ).toBe(
      'Not issued: this learner was withdrawn, but an older enrolment record still says enrolled.',
    );
  });
});
