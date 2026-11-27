import { createHmac } from 'crypto';
import { UnauthorizedException } from '@nestjs/common';
import {
  ENQUEUE_INTENT,
  LINK_A,
  SCHOOL,
  TENANT,
  buildFake,
  type Fake,
  type Row,
} from '../outbox/comm-outbox-fake.spec-helper';
import { CommProviderCallbackService } from '../provider-callback/comm-provider-callback.service';
import {
  ListedProviderStatusVerifiers,
  SANDBOX_SIGNATURE_HEADER,
  type CommProviderStatusVerifier,
} from '../provider-callback/comm-provider-status-verifier';
import {
  ACCOUNT,
  PROVIDER,
  SECRET,
  callbackService,
  deliver,
  signed,
  statusBody,
  withProviderStatusTables,
} from '../provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-019 (BP-COMMS-VERIFICATION-001): callback replay and altered
 * callback. Each case injects one fault on the authenticated provider-callback path and
 * asserts that nothing moved. Mutation proof: remove the guard the case names (the
 * signature check over raw bytes, the provider match, the replay key) and the case
 * fails. Written, not run (owner order 2026-11-10).
 */

function seedIndeterminate(fake: Fake): Row {
  const row: Row = {
    id: 'outbox-019',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    channel: 'sms',
    purpose: 'guardian_messaging',
    recipient_relationship_id: LINK_A,
    body: 'Meeting at 9 tomorrow',
    reserved_segments: 1,
    state: 'indeterminate',
    suppression_reason: 'ACCEPTANCE_NOT_RECORDED',
    generation: 3,
    delivery_state: null,
    provider: PROVIDER,
    provider_account_ref: ACCOUNT,
    provider_reference: 'prov-ref-1',
    cost_minor: null,
    cost_currency: null,
    effect_id: '12121212-1212-4212-8212-121212121212',
    batch_intent_id: ENQUEUE_INTENT,
    not_before: null,
    released_at: null,
    created_at: new Date('2026-11-12T07:00:00.000Z'),
    updated_at: new Date('2026-11-12T07:00:00.000Z'),
  };
  fake.outbox.push(row);
  return row;
}

function setup() {
  const fake = buildFake();
  const status = withProviderStatusTables(fake);
  const row = seedIndeterminate(fake);
  return { fake, status, row, service: callbackService(fake) };
}

function expectUntouched(row: Row, events: Row[]) {
  expect(row.state).toBe('indeterminate');
  expect(row.generation).toBe(3);
  expect(events).toHaveLength(0);
}

describe('FR-019 altered callback', () => {
  it('refuses raw bytes changed after signing (status flipped), keeping the original signature', async () => {
    const { service, row, status } = setup();
    const original = statusBody({ status: 'rejected' });
    const { headers } = signed(original);
    const altered = statusBody({ status: 'accepted' });
    const alteredRaw = Buffer.from(JSON.stringify(altered));
    await expect(
      service.receive(PROVIDER, alteredRaw, headers, altered),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it('refuses a body whose account was changed after signing', async () => {
    const { service, row, status } = setup();
    const { headers } = signed(statusBody());
    const altered = statusBody({ account_ref: 'attacker-account' });
    await expect(
      service.receive(
        PROVIDER,
        Buffer.from(JSON.stringify(altered)),
        headers,
        altered,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it.each([
    ['uppercase hex', (s: string) => s.toUpperCase()],
    ['truncated', (s: string) => s.slice(0, 63)],
    [
      'one byte flipped',
      (s: string) => `${s.slice(0, 62)}${s[62] === '0' ? '1' : '0'}${s[63]}`,
    ],
    ['empty', () => ''],
  ])('refuses a %s signature', async (_label, mutate) => {
    const { service, row, status } = setup();
    const body = statusBody();
    const { rawBody, headers } = signed(body);
    const bad = {
      [SANDBOX_SIGNATURE_HEADER]: mutate(headers[SANDBOX_SIGNATURE_HEADER]),
    };
    await expect(
      service.receive(PROVIDER, rawBody, bad, body),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it('refuses a signature made with another key of the right length', async () => {
    const { service, row, status } = setup();
    await expect(
      deliver(service, statusBody(), Buffer.alloc(32, 1)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it('refuses a correctly signed callback posted on another provider route', async () => {
    const { service, row, status } = setup();
    const body = statusBody();
    const { rawBody, headers } = signed(body);
    await expect(
      service.receive('other-provider', rawBody, headers, body),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it('refuses when a verifier reports a status for a different provider than the route', async () => {
    const fake = buildFake();
    const status = withProviderStatusTables(fake);
    const row = seedIndeterminate(fake);
    const lying: CommProviderStatusVerifier = {
      provider: PROVIDER,
      supportsDeliveryReports: true,
      verify: async ({ body }) => ({
        provider: 'someone-else',
        accountRef: ACCOUNT,
        eventRef: body.event_ref,
        providerReference: body.provider_reference ?? null,
        clientReference: null,
        status: body.status,
        cost: null,
        occurredAt: new Date(body.occurred_at),
      }),
    };
    const service = new CommProviderCallbackService(
      fake.prisma as never,
      new ListedProviderStatusVerifiers([lying]),
    );
    const body = statusBody();
    const { rawBody, headers } = signed(body);
    await expect(
      service.receive(PROVIDER, rawBody, headers, body),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it('refuses (fails closed) when the verifier throws', async () => {
    const fake = buildFake();
    const status = withProviderStatusTables(fake);
    const row = seedIndeterminate(fake);
    const broken: CommProviderStatusVerifier = {
      provider: PROVIDER,
      supportsDeliveryReports: true,
      verify: () => Promise.reject(new Error('verifier down')),
    };
    const service = new CommProviderCallbackService(
      fake.prisma as never,
      new ListedProviderStatusVerifiers([broken]),
    );
    const body = statusBody();
    const { rawBody, headers } = signed(body);
    await expect(
      service.receive(PROVIDER, rawBody, headers, body),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });

  it('refuses an unparseable occurred_at even when correctly signed', async () => {
    const { service, row, status } = setup();
    await expect(
      deliver(service, statusBody({ occurred_at: 'not-a-date' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expectUntouched(row, status.events);
  });
});

describe('FR-019 callback replay', () => {
  it('a replay storm applies the status once: one transition, one acceptance, one audit row', async () => {
    const { service, row, status, fake } = setup();
    const outcomes = [];
    for (let i = 0; i < 3; i += 1) {
      outcomes.push((await deliver(service, statusBody())).outcome);
    }
    expect(outcomes).toEqual(['applied', 'replayed', 'replayed']);
    expect(row.state).toBe('accepted');
    expect(row.generation).toBe(4);
    expect(status.events).toHaveLength(1);
    expect(fake.acceptances).toHaveLength(1);
    expect(fake.audit).toHaveLength(1);
  });

  it('a replayed event id carrying a different, re-signed status changes nothing', async () => {
    const { service, row, status } = setup();
    await deliver(service, statusBody({ status: 'accepted' }));
    const again = await deliver(service, statusBody({ status: 'rejected' }));
    expect(again).toEqual({ outcome: 'replayed' });
    expect(row.state).toBe('accepted');
    expect(row.generation).toBe(4);
    expect(status.events).toHaveLength(1);
  });

  it('the replay key is the provider account plus event id: the same id under another account is refused, not applied', async () => {
    const { service, row, status } = setup();
    await deliver(service, statusBody());
    const body = statusBody({ account_ref: 'other-account' });
    const rawBody = Buffer.from(JSON.stringify(body));
    const signature = createHmac('sha256', SECRET)
      .update(rawBody)
      .digest('hex');
    await expect(
      service.receive(
        PROVIDER,
        rawBody,
        { [SANDBOX_SIGNATURE_HEADER]: signature },
        body,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(row.generation).toBe(4);
    expect(status.events).toHaveLength(1);
  });
});
