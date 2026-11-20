import {
  evaluateOperationChannel,
  VerifiedCredentials,
} from './surface-credential-paths.helper';

const native: VerifiedCredentials = {
  bearerPresent: true,
  bearerVerified: true,
  sessionCookiePresent: false,
  sessionCookieVerified: false,
};
const catalogue = new Map([['enabled.operation', ['BFF_SESSION' as const]]]);

// OWNER-IDENTITY-001-NATIVE-CUSTODY leaves representation to the accepted
// threat-model ADR under OWNER-NATIVE-SECURITY-001. Backend channel refusal is
// evidence of containment only, not device storage inspection or native custody.
it('BP-NATIVE-PROVIDER-CUSTODY-001 FR-022 NOT_PROVEN (accepted threat-model ADR choosing the native at-rest session representation)', () => {
  expect(
    evaluateOperationChannel('enabled.operation', native, catalogue),
  ).toMatchObject({
    admitted: false,
    findings: [{ reason: 'credential_channel_not_admitted' }],
  });
});

it('BP-NATIVE-PROVIDER-CUSTODY-001 FR-023 NOT_PROVEN (accepted threat-model ADR choosing the native at-rest session representation)', () => {
  expect(
    evaluateOperationChannel('native.operation', native, catalogue),
  ).toMatchObject({
    admitted: false,
    findings: [{ reason: 'operation_not_catalogued' }],
  });
});

it('BP-NATIVE-PROVIDER-CUSTODY-001 US-26.1 NOT_PROVEN (accepted threat-model ADR choosing the native at-rest session representation)', () => {
  expect(
    evaluateOperationChannel(
      'enabled.operation',
      {
        ...native,
        sessionCookiePresent: true,
        sessionCookieVerified: true,
      },
      catalogue,
    ),
  ).toMatchObject({
    admitted: false,
    findings: [{ reason: 'credential_mixed' }],
  });
});
