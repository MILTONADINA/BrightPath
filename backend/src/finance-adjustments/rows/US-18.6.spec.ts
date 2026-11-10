import { derivePlanState } from '../finance-plan-state.helper';
import { educationAccessAffectedByPaymentState, collectionActionPermitted } from '../finance-controls.contract';

describe('US-18.6 debt actions and plans are separate governed operations with education safeguards', () => {
  it('missed installments keep the plan in review and never touch access', () => {
    expect(derivePlanState(['proposed', 'accepted', 'missed_installment', 'missed_installment'])).toBe('review');
    expect(educationAccessAffectedByPaymentState('review')).toBe(false);
  });

  it('no reminder, penalty or collection can act without an approved policy', () => {
    expect(collectionActionPermitted(undefined)).toBe(false);
  });
});
