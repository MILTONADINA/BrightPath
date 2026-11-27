import {
  accountingExportAdmissible,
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

  it('admits an accounting export only when a complete approved contract is supplied', () => {
    expect(accountingExportAdmissible()).toBe(false);
    expect(accountingExportAdmissible([])).toBe(false);
    const complete = {
      approved: true,
      jurisdiction: 'KE',
      version: '1',
      debit_credit_mapping_ref: 'map-1',
      target_acknowledgement_ref: 'ack-1',
    };
    expect(accountingExportAdmissible([complete])).toBe(true);
    expect(accountingExportAdmissible([{ ...complete, approved: false }])).toBe(
      false,
    );
    expect(accountingExportAdmissible([{ ...complete, version: '' }])).toBe(
      false,
    );
  });
});
