import {
  MESSAGING_CHANNELS,
  admitProviderOperation,
  type ProviderOperationDecisionFacts,
  type ProviderOperationFamily,
  type ProviderOperationRequest,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  admitAuthFactor,
  type AuthFactorAdmissionInput,
} from './auth-factor-provider-operation.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

function decision(
  family: ProviderOperationFamily,
  operation: string,
): ProviderOperationDecisionFacts {
  return {
    id: `dec-${family}-${operation}`,
    tenantId: TENANT,
    organizationId: SCHOOL,
    family,
    operation,
    provider: 'fixture-idp',
    accountRef: 'acct-1',
    environment: 'LIVE',
    country: 'KE',
    currency: null,
    validFrom: new Date('2026-01-01T00:00:00Z'),
    validTo: new Date('2027-01-01T00:00:00Z'),
    revokedAt: null,
  };
}

function messagingRequest(channel: string): ProviderOperationRequest {
  return {
    key: { family: 'MESSAGING', operation: channel },
    tenantId: TENANT,
    organizationId: SCHOOL,
    provider: 'fixture-idp',
    accountRef: 'acct-1',
    environment: 'LIVE',
    country: 'KE',
    currency: null,
  };
}

function factorInput(factor: string): AuthFactorAdmissionInput {
  return {
    tenantId: TENANT,
    organizationId: SCHOOL,
    factor,
    provider: 'fixture-idp',
    accountRef: 'acct-1',
    environment: 'LIVE',
    country: 'KE',
  };
}

describe('feature 75 BP-INT-PROVIDER-001 FR-015 NOT_PROVEN (helper-level admission only; messaging email dispatch in communication/email never asks the exact-operation channel admission) operation admission', () => {
  it('feature 75 BP-INT-PROVIDER-001 FR-015 NOT_PROVEN (helper-level admission only; messaging email dispatch in communication/email never asks the exact-operation channel admission): an approved SMS channel or sms_otp factor admits only its own exact operation for the same provider, never a sibling channel or factor', () => {
    const decisions = [
      decision('MESSAGING', 'SMS'),
      decision('IDENTITY', 'sms_otp'),
    ];

    const admittedChannels = MESSAGING_CHANNELS.filter(
      (channel) =>
        admitProviderOperation(messagingRequest(channel), decisions, NOW)
          .outcome === 'allow',
    );
    expect(admittedChannels).toEqual(['SMS']);

    expect(admitAuthFactor(factorInput('sms_otp'), decisions, NOW)).toEqual({
      outcome: 'allow',
      decisionId: 'dec-IDENTITY-sms_otp',
    });
    expect(admitAuthFactor(factorInput('email_otp'), decisions, NOW)).toEqual({
      outcome: 'deny',
      reason: 'operation_not_admitted',
    });
    expect(admitAuthFactor(factorInput('passkey'), decisions, NOW)).toEqual({
      outcome: 'deny',
      reason: 'operation_not_admitted',
    });

    const messagingOnly = [decision('MESSAGING', 'SMS')];
    expect(admitAuthFactor(factorInput('sms_otp'), messagingOnly, NOW)).toEqual(
      { outcome: 'deny', reason: 'operation_not_admitted' },
    );
  });
});
