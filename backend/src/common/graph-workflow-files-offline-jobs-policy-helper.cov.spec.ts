import { decideGate } from './graph-workflow-files-offline-jobs-policy-helper';

describe('offline job gate order', () => {
  it('names the profile gate before later gates', () => {
    expect(
      decideGate({
        profileAdmitted: false,
        authorityCurrent: false,
        entitlementOpen: true,
        providerAdmitted: true,
      }),
    ).toEqual({ open: false, gate: 'profile', reasonClass: 'operation_not_admitted' });
  });

  it('names a lapsed entitlement after authority is current', () => {
    expect(
      decideGate({
        profileAdmitted: true,
        authorityCurrent: true,
        entitlementOpen: false,
        providerAdmitted: true,
      }),
    ).toEqual({ open: false, gate: 'entitlement', reasonClass: 'entitlement_lapsed' });
  });
});
