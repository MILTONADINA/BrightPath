import type { ProviderOperationDecisionFacts } from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  MESSAGING_CHANNELS,
  admitProviderOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  admitMessagingChannel,
  isMessagingChannel,
} from './communication-provider-operation.helper';
import { admitAuthFactor } from '../auth/auth-factor-provider-operation.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const T = 'tenant-1';
const S = 'school-1';

const decision = (
  family: ProviderOperationDecisionFacts['family'],
  operation: string,
  currency: string | null = null,
): ProviderOperationDecisionFacts => ({
  id: `dec-${family}-${operation}`,
  tenantId: T,
  organizationId: S,
  family,
  operation,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency,
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validTo: new Date('2027-01-01T00:00:00Z'),
  revokedAt: null,
});

const base = {
  tenantId: T,
  organizationId: S,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
};

describe('FR-015 US-75.5 one operation proof never admits another across money, messaging and identity', () => {
  it('FR-015 approving one messaging channel leaves every sibling channel denied', () => {
    const decisions = [decision('MESSAGING', 'SMS')];
    for (const channel of MESSAGING_CHANNELS) {
      const verdict = admitMessagingChannel(
        { ...base, channel },
        decisions,
        NOW,
      );
      expect(verdict.outcome).toBe(channel === 'SMS' ? 'allow' : 'deny');
    }
    expect(isMessagingChannel('WHATSAPP')).toBe(true);
    expect(isMessagingChannel('FAX')).toBe(false);
  });

  it('FR-015 approving one identity factor leaves a sibling factor of the same provider denied', () => {
    const decisions = [decision('IDENTITY', 'totp')];
    expect(
      admitAuthFactor({ ...base, factor: 'totp' }, decisions, NOW).outcome,
    ).toBe('allow');
    expect(
      admitAuthFactor({ ...base, factor: 'sms_otp' }, decisions, NOW).outcome,
    ).toBe('deny');
    expect(
      admitAuthFactor({ ...base, factor: 'TOTP; drop' }, decisions, NOW)
        .outcome,
    ).toBe('deny');
  });

  it('US-75.5 a decision in one family never admits the same-named operation in another family', () => {
    const smsMessaging = [decision('MESSAGING', 'SMS')];
    expect(
      admitAuthFactor({ ...base, factor: 'sms' }, smsMessaging, NOW).outcome,
    ).toBe('deny');
    const collection = [decision('MONEY', 'COLLECTION', 'KES')];
    expect(
      admitMessagingChannel({ ...base, channel: 'SMS' }, collection, NOW)
        .outcome,
    ).toBe('deny');
    expect(
      admitProviderOperation(
        {
          ...base,
          key: { family: 'MONEY', operation: 'PROMPT' },
          currency: 'KES',
        },
        [...collection, ...smsMessaging],
        NOW,
      ).outcome,
    ).toBe('deny');
  });
});
