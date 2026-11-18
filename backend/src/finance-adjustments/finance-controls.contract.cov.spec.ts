import {
  collectionActionPermitted,
  educationAccessAffectedByPaymentState,
} from './finance-controls.contract';

describe('finance controls contract', () => {
  it('never permits a collection action while activation is compiled false', () => {
    const full = {
      approved: true,
      basis_ref: 'b',
      notice_ref: 'n',
      hardship_ref: 'h',
      dispute_ref: 'd',
      cost_ref: 'c',
    };
    expect(collectionActionPermitted(full)).toBe(false);
    expect(collectionActionPermitted(null)).toBe(false);
    expect(collectionActionPermitted(undefined)).toBe(false);
  });

  it('never lets a payment state affect education access', () => {
    expect(educationAccessAffectedByPaymentState('OVERDUE')).toBe(false);
  });
});
