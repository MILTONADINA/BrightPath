import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FeaturePhoneProviderAdapter } from '../../attendance/tertiary-feature-phone.adapter';
import { MACHINE_FIXTURE_ID } from './machine-route-payloads.spec-helper';
import {
  callbackHarness,
  PAYMENT_OP,
  signPayment,
} from '../../integrations/provider-callback.spec-helper';
import {
  signed,
  statusBody,
} from '../../communication/provider-callback/comm-provider-status-fake.spec-helper';
import {
  sandboxCallbackMac,
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
} from '../../integrations/lms-video-webhook.helper';
import {
  harness,
  OPERATION,
  signedCallback,
  successEvent,
} from '../../finance-collection/provider/provider.spec-harness';

export const PROVIDER_FIXTURE_SECRET =
  'machine-provider-test-secret-32-characters';
export const integrationFixture = callbackHarness(PAYMENT_OP);
export const paymentFixture = harness();
export const attendanceAuthenticate = jest.fn(
  ({
    headers,
    rawBody,
  }: {
    headers: Record<string, string | string[] | undefined>;
    rawBody: Buffer;
  }) => {
    const expected = createHmac('sha256', PROVIDER_FIXTURE_SECRET)
      .update(rawBody)
      .digest('hex');
    const actual = headers['x-attendance-signature'];
    return Promise.resolve(
      typeof actual === 'string' &&
        actual.length === expected.length &&
        timingSafeEqual(Buffer.from(actual), Buffer.from(expected)),
    );
  },
);
export const attendanceVerify = jest.fn().mockResolvedValue({
  authenticated: true,
  tenantId: MACHINE_FIXTURE_ID,
  organizationId: MACHINE_FIXTURE_ID,
  providerAccountRef: 'fixture-account',
  accountBound: true,
  costAuthorityCurrent: true,
  identityBindingRef: 'fixture-binding',
  simSwapDetected: false,
  disclosureCurrent: true,
});
export const attendanceAdapter: FeaturePhoneProviderAdapter = {
  provider: 'sandbox',
  authenticate: attendanceAuthenticate,
  verify: attendanceVerify,
};

export function providerDelivery(controller: string): {
  label: string;
  rawBody: Buffer;
  headers: Record<string, string>;
} {
  if (controller === 'CommProviderCallbackController')
    return {
      label: 'sandbox',
      ...signed(statusBody()),
    };
  if (controller === 'ProviderCallbackController')
    return {
      label: PAYMENT_OP,
      ...signPayment(
        integrationFixture.key.secret,
        '{"status":"settled","reference":"fixture"}',
      ),
    };
  if (controller === 'LmsVideoWebhookController') {
    const rawBody = Buffer.from(
      JSON.stringify({
        event_id: 'fixture-event',
        event_type: 'participant.joined',
        provider_session_ref: 'fixture-session',
        lesson_ref: MACHINE_FIXTURE_ID,
        participant_ref: 'fixture-participant',
        occurred_at: new Date().toISOString(),
      }),
    );
    const timestamp = Math.floor(Date.now() / 1000);
    return {
      label: 'fixture_account',
      rawBody,
      headers: {
        [SANDBOX_SIGNATURE_HEADER]: sandboxCallbackMac(
          PROVIDER_FIXTURE_SECRET,
          rawBody,
          timestamp,
        ),
        [SANDBOX_TIMESTAMP_HEADER]: String(timestamp),
      },
    };
  }
  if (controller === 'PaymentProviderCallbackController') {
    const delivery = signedCallback(successEvent('machine-fixture-effect'));
    return {
      label: OPERATION,
      rawBody: delivery.raw,
      headers: delivery.headers,
    };
  }
  if (controller !== 'TertiaryFeaturePhoneController')
    throw new Error(`Missing provider fixture: ${controller}`);
  const rawBody = Buffer.from(
    '{ "channel":"SMS", "replay_key":"fixture-message", "msisdn_token":"fixture-token", "code":"OK1" }',
  );
  return {
    label: 'sandbox',
    rawBody,
    headers: {
      'x-attendance-signature': createHmac('sha256', PROVIDER_FIXTURE_SECRET)
        .update(rawBody)
        .digest('hex'),
    },
  };
}
