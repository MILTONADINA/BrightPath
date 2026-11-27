import {
  correlateCallback,
  ALLOWED_SANDBOX_ENVIRONMENT,
} from './provider-sandbox-case.helper';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';
import {
  ACTOR,
  TENANT,
  makeWebhookPrisma,
} from '../integrations/testing/webhook-prisma.fixture';

describe('US-76.4 provider boundary behaviour is exercised before activation', () => {
  const ctx = {
    environment: ALLOWED_SANDBOX_ENVIRONMENT,
    accountId: 'acct',
    tenantId: 't',
    knownIntents: new Set(['i-1']),
    seenEventIds: new Set(['e-seen']),
    quotaRemaining: 0,
  };
  const cb = {
    environment: ALLOWED_SANDBOX_ENVIRONMENT,
    accountId: 'acct',
    tenantId: 't',
    correlationKey: 'i-1',
    eventId: 'e-new',
  };

  it('account and environment substitution are denials', () => {
    expect(correlateCallback({ ...cb, accountId: 'other' }, ctx)).toEqual({
      outcome: 'DENIED',
      reason: 'wrong_account',
    });
    expect(correlateCallback({ ...cb, environment: 'live' }, ctx)).toEqual({
      outcome: 'DENIED',
      reason: 'wrong_environment',
    });
  });

  it('callback-before-request and replay are reconciliations with no second effect', () => {
    expect(
      correlateCallback({ ...cb, correlationKey: 'unknown' }, ctx),
    ).toEqual({ outcome: 'RECONCILED', reason: 'parked_until_request' });
    expect(correlateCallback({ ...cb, eventId: 'e-seen' }, ctx)).toEqual({
      outcome: 'RECONCILED',
      reason: 'duplicate_deduplicated',
    });
  });

  it('substitution, ordering, replay, quota and revocation are each recorded', async () => {
    const prisma = makeWebhookPrisma();
    await new ProviderSandboxRecorderService(prisma as never).runAndRecord(
      TENANT,
      ACTOR,
      'sandbox',
    );
    const rows = prisma.provider_sandbox_case_records.createMany.mock
      .calls[0][0].data as Array<{ case_id: string; observed_outcome: string }>;
    const byId = Object.fromEntries(
      rows.map((r) => [r.case_id, r.observed_outcome]),
    );
    expect(byId).toEqual(
      expect.objectContaining({
        wrong_account: 'DENIED',
        wrong_environment: 'DENIED',
        callback_before_request: 'RECONCILED',
        replay: 'DENIED',
        quota_exhaustion: 'DENIED',
        subscription_revocation: 'DENIED',
      }),
    );
  });
});
