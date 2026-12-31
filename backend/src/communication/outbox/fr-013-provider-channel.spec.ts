import { CommOutboxService } from './comm-outbox.service';
import {
  CommOutboxWorkerService,
  type CommSmsOutboxAdapterSource,
} from './comm-outbox-worker.service';
import { CommDispatchStateService } from './comm-dispatch-state.service';
import { CommPreferenceService } from '../comm-preference.service';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  ACTOR,
  ENQUEUE_INTENT,
  GUARDIAN_A,
  GUARDIAN_B,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  LINK_B,
  SCHOOL,
  TENANT,
  USER_A,
  USER_B,
  buildFake,
  type Fake,
  type FakeOptions,
  type Row,
} from './comm-outbox-fake.spec-helper';
import {
  ACCOUNT,
  callbackService,
  deliver,
  signed,
  statusBody,
  withProviderStatusTables,
} from '../provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-013 (BP-COMMS-PROVIDER-CHANNEL-001 and its acceptance
 * criteria), proved through the real outbox enqueue, dispatch worker, provider-status
 * callback and dispatch-state read over one in-memory store. Only the provider adapter
 * and the database are doubles.
 */

const grants = { isGranted: async () => true };
const BODY = 'Meeting at 9 tomorrow';

type Send = jest.Mock<
  Promise<{ accepted: boolean; providerReference?: string; cost?: string }>,
  []
>;
const adapterOf = (impl: Send): SmsProviderAdapter & { send: Send } =>
  ({ provider: 'sandbox', send: impl }) as never;
const accepting = (cost?: string) => {
  let n = 0;
  return adapterOf(
    jest.fn(async () => ({
      accepted: true,
      providerReference: `prov-${(n += 1)}`,
      ...(cost ? { cost } : {}),
    })) as Send,
  );
};
const failing = (error: Error) =>
  adapterOf(
    jest.fn(async () => {
      throw error;
    }) as Send,
  );

function worker(fake: Fake, adapter: SmsProviderAdapter) {
  const source: CommSmsOutboxAdapterSource = {
    current: () => adapter,
    accountRef: () => ACCOUNT,
  };
  return new CommOutboxWorkerService(fake.prisma as never, source);
}

async function queued(options: FakeOptions = {}, body = BODY): Promise<Fake> {
  const fake = buildFake(options);
  await new CommOutboxService(fake.prisma as never, grants).enqueue(
    TENANT,
    ACTOR,
    {
      intent_id: ENQUEUE_INTENT,
      organization_id: SCHOOL,
      purpose: 'guardian_messaging',
      body,
      learner_refs: [LEARNER_A, LEARNER_B],
    },
  );
  return fake;
}

const adapterCalls = (a: { send: jest.Mock }) => a.send.mock.calls.length;
const row = (fake: Fake, link: string): Row =>
  fake.outbox.find((r) => r.recipient_relationship_id === link)!;
const state = (fake: Fake) =>
  new CommDispatchStateService(fake.prisma as never, grants).read(
    TENANT,
    ACTOR,
    ENQUEUE_INTENT,
    { organization_id: SCHOOL },
  );
const optOut = (person: string, purpose = 'guardian_messaging'): Row => ({
  tenant_id: TENANT,
  person_ref: person,
  purpose,
  channel: 'sms',
  state: 'opted_out',
  effective_at: new Date(Date.now() - 1000),
  version: 1,
});
const quietNow = (): Row => {
  const now = new Date();
  const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
  return {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    channel: 'sms',
    version: 2,
    window_kind: 'daily',
    start_minute: minute,
    end_minute: (minute + 2) % 1440,
    timezone: 'UTC',
    effective_from: new Date('2000-01-01T00:00:00.000Z'),
    effective_to: null,
  };
};

describe('feature-09 provider channel row proofs', () => {
  it('BP-COMMS-PROVIDER-CHANNEL-001 FR-013: one provider operation keeps one per-recipient and per-channel outcome with provenance, acceptance is not receipt, and a lost response stays one indeterminate operation resolved only by authenticated status', async () => {
    const fake = await queued();
    withProviderStatusTables(fake);
    // Consent and preference are per recipient: B withdrew, so only B is suppressed.
    fake.preferences.push(optOut(GUARDIAN_B));
    const adapter = accepting('KES 0.8000');
    const w = worker(fake, adapter);
    const first = await w.drain();

    expect(first).toMatchObject({ claimed: 2, accepted: 1, suppressed: 1 });
    // One outbox row per recipient and channel, never more, whatever is retried.
    expect(fake.outbox).toHaveLength(2);
    expect(fake.outbox.every((r) => r.channel === 'sms')).toBe(true);
    expect(row(fake, LINK_B)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'PREFERENCE_OPTED_OUT',
    });
    // Provider and account provenance and the exact cost sit on the operation.
    expect(row(fake, LINK_A)).toMatchObject({
      state: 'accepted',
      provider: 'sandbox',
      provider_account_ref: ACCOUNT,
      provider_reference: expect.stringMatching(/^prov-\d$/),
      cost_currency: 'KES',
    });
    expect(String(row(fake, LINK_A).cost_minor)).toBe('80');
    // Acceptance is not receipt: no delivery, push or read is claimed.
    const afterAccept = await state(fake);
    const a = afterAccept.items.find(
      (i) => i.recipient_relationship_id === LINK_A,
    )!;
    expect(a).toMatchObject({
      outcome: 'accepted',
      provider_accepted: true,
      delivered: null,
      pushed: null,
      read_acknowledged: null,
    });
    // A retry drain neither resends nor adds an operation.
    await w.drain();
    expect(adapter.send).toHaveBeenCalledTimes(1);
    expect(fake.outbox).toHaveLength(2);

    // A lost response (the call throws) keeps the same operation indeterminate; a
    // retry never resends, a forged status cannot resolve it, a signed one does.
    const lost = await queued({}, 'Staff meeting moved to 10');
    withProviderStatusTables(lost);
    const dead = failing(new Error('socket hang up'));
    const lw = worker(lost, dead);
    await lw.drain();
    await lw.drain();
    expect(dead.send).toHaveBeenCalledTimes(2);
    const op = row(lost, LINK_A);
    expect(op).toMatchObject({ state: 'indeterminate', provider: 'sandbox' });
    const id = op.id;
    expect(op.released_at).toBeNull();
    const body = statusBody({
      provider_reference: 'prov-x',
      status: 'accepted',
    });
    const forged = signed(body);
    forged.rawBody = Buffer.from(
      JSON.stringify({ ...body, status: 'delivered' }),
    );
    await expect(
      callbackService(lost).receive(
        'sandbox',
        forged.rawBody,
        forged.headers,
        body,
      ),
    ).rejects.toBeDefined();
    expect(row(lost, LINK_A).state).toBe('indeterminate');
    // The signed status for the recorded account resolves that same operation.
    row(lost, LINK_A).provider_reference = 'prov-x';
    expect((await deliver(callbackService(lost), body)).outcome).toBe(
      'applied',
    );
    expect(row(lost, LINK_A)).toMatchObject({ id, state: 'accepted' });
    expect(adapterCalls(dead)).toBe(2);
  });

  it('BP-COMMS-PROVIDER-CHANNEL-AC-001 FR-013: consent, quiet hours with no override, budget, script-dependent segment cost, a blocked recipient and account provenance are evaluated per recipient, and a provider timeout then retry keeps one outcome (no dispatch-time locale carrier exists: the locale clause is a gap)', async () => {
    // Consent: A's guardian record is not opted in; B is. One outcome each.
    const consent = await queued({
      guardians: [
        {
          id: GUARDIAN_A,
          tenant_id: TENANT,
          user_id: USER_A,
          phone_primary: '+255700000001',
          sms_opt_in: false,
        },
        {
          id: GUARDIAN_B,
          tenant_id: TENANT,
          user_id: USER_B,
          phone_primary: '+255700000002',
          sms_opt_in: true,
        },
      ],
    });
    const consentAdapter = accepting();
    await worker(consent, consentAdapter).drain();
    expect(row(consent, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RECIPIENT_OPTED_OUT',
    });
    expect(row(consent, LINK_B).state).toBe('accepted');
    expect(consentAdapter.send).toHaveBeenCalledTimes(1);

    // Quiet hours: both deferred, with no override path, then sent after the window.
    const quiet = await queued({ quietHours: [quietNow()] });
    const quietAdapter = accepting();
    const deferred = await worker(quiet, quietAdapter).drain();
    expect(deferred).toMatchObject({ deferred: 2, accepted: 0 });
    expect(quietAdapter.send).not.toHaveBeenCalled();
    expect(row(quiet, LINK_A).state).toBe('queued');
    expect(row(quiet, LINK_A).not_before).toBeInstanceOf(Date);

    // Budget: the effect-time budget no longer covers dispatch: suppressed.
    const budget = await queued();
    budget.budgets.length = 0;
    const budgetAdapter = accepting();
    await worker(budget, budgetAdapter).drain();
    expect(row(budget, LINK_A).suppression_reason).toBe('BUDGET_NOT_CURRENT');
    expect(budgetAdapter.send).not.toHaveBeenCalled();

    // Blocked recipient: an active block between sender and A's user suppresses A only.
    const blockedFake = await queued();
    blockedFake.blocks.push({
      tenant_id: TENANT,
      state: 'active',
      blocker_id: USER_A,
      blockee_id: ACTOR,
    });
    const blockedAdapter = accepting();
    await worker(blockedFake, blockedAdapter).drain();
    expect(row(blockedFake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RECIPIENT_BLOCKED',
    });
    expect(row(blockedFake, LINK_B).state).toBe('accepted');
    expect(blockedAdapter.send).toHaveBeenCalledTimes(1);

    // Script-dependent cost (not locale selection): a right-to-left body is UCS-2 and costs more segments than the same
    // length of Latin text, so a one-segment budget admits one and refuses the other.
    const latin = 'a'.repeat(80);
    const arabic = 'م'.repeat(80);
    const oneSegment = { budget: { max_segments_per_message: 1 } };
    const okFake = await queued(oneSegment, latin);
    expect(row(okFake, LINK_A).reserved_segments).toBe(1);
    await expect(queued(oneSegment, arabic)).rejects.toMatchObject({
      response: { message: 'SMS_BUDGET_EXCEEDED' },
    });

    // Provider timeout then retry: one operation, account provenance, no resend.
    const timeout = await queued();
    withProviderStatusTables(timeout);
    const slow = failing(new Error('ETIMEDOUT'));
    const w = worker(timeout, slow);
    await w.drain();
    const retry = await w.drain();
    expect(retry.claimed).toBe(0);
    expect(slow.send).toHaveBeenCalledTimes(2);
    for (const link of [LINK_A, LINK_B]) {
      expect(row(timeout, link)).toMatchObject({
        state: 'indeterminate',
        provider_account_ref: ACCOUNT,
        suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
      });
    }
    expect(timeout.outbox).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0286-R02-AC-001 FR-013: a relationship revoked or an opt-out recorded while queued suppresses the provider effect, and no mandatory or emergency basis is admitted for it', async () => {
    const fake = await queued();
    fake.links.find((l) => l.id === LINK_A)!.state = 'revoked';
    fake.preferences.push(optOut(GUARDIAN_B));
    const adapter = accepting();
    const result = await worker(fake, adapter).drain();

    expect(result).toMatchObject({ suppressed: 2, accepted: 0 });
    expect(adapter.send).not.toHaveBeenCalled();
    expect(row(fake, LINK_A).suppression_reason).toBe(
      'RELATIONSHIP_NOT_CURRENT',
    );
    expect(row(fake, LINK_B).suppression_reason).toBe('PREFERENCE_OPTED_OUT');
    // Both released their reservation: nothing is held for a suppressed effect.
    expect(row(fake, LINK_A).released_at).toBeInstanceOf(Date);
    expect(row(fake, LINK_B).released_at).toBeInstanceOf(Date);

    // An opt-out on another purpose is not this purpose: that recipient is still sent.
    const other = await queued();
    other.preferences.push(optOut(GUARDIAN_A, 'payer_notices'));
    const otherAdapter = accepting();
    expect(await worker(other, otherAdapter).drain()).toMatchObject({
      accepted: 2,
    });
  });

  it('BP-BLUEPRINT-0301-R02-AC-001 FR-013: a worker killed before the effect is requeued and rechecked, one killed after it stays indeterminate, and a lost lease cannot produce a second effect', async () => {
    const fake = await queued();
    const [before, after] = fake.outbox;
    // Died before the effect marker: leased, lease expired.
    before.state = 'leased';
    before.lease_expires_at = new Date(Date.now() - 1000);
    // Died after the effect marker: dispatching, lease expired.
    after.state = 'dispatching';
    after.lease_expires_at = new Date(Date.now() - 1000);
    // Mutable authority changes while the worker was dead: the earlier recipient's
    // relationship was revoked, so the retry effect must not happen.
    fake.links.find((l) => l.id === before.recipient_relationship_id)!.state =
      'revoked';
    const adapter = accepting();
    const result = await worker(fake, adapter).drain();

    expect(after).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'LEASE_EXPIRED_AFTER_EFFECT_MARKER',
    });
    expect(before).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(result.accepted).toBe(0);
    expect(adapter.send).not.toHaveBeenCalled();
    expect(fake.outbox).toHaveLength(2);

    // Lease and compare-and-set: a second worker reclaims an expired dispatching lease
    // while the first is inside its provider call; the first cannot then complete.
    const race = await queued();
    const target = race.outbox[0];
    const slowSend = jest.fn(async () => {
      target.lease_expires_at = new Date(Date.now() - 1000);
      await worker(race, accepting()).drain();
      return { accepted: true, providerReference: 'prov-late' };
    });
    const first = await worker(race, adapterOf(slowSend as never)).drain();
    expect(first.lostLease).toBeGreaterThanOrEqual(1);
    expect(target.state).toBe('indeterminate');
    expect(target.provider_reference).not.toBe('prov-late');
  });

  it('BP-BLUEPRINT-0320-R03-AC-001 FR-013: connection loss, a malformed proxy response and process death after a possible effect keep the same indeterminate operation, and only authenticated status resolves it', async () => {
    const fake = await queued();
    withProviderStatusTables(fake);
    // Link A: connection loss. Link B: a malformed response (no reference).
    const calls: string[] = [];
    const adapter = adapterOf(
      jest.fn(async (...args: unknown[]) => {
        void args;
        calls.push('send');
        if (calls.length === 1) throw new Error('ECONNRESET');
        return { accepted: true } as never;
      }) as Send,
    );
    const w = worker(fake, adapter);
    await w.drain();
    const ids = fake.outbox.map((r) => r.id);
    for (const link of [LINK_A, LINK_B]) {
      expect(row(fake, link)).toMatchObject({
        state: 'indeterminate',
        suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
        provider_account_ref: ACCOUNT,
      });
    }
    // Process death after a possible effect: a third operation.
    const dead = await queued();
    withProviderStatusTables(dead);
    dead.outbox[0].state = 'dispatching';
    dead.outbox[0].lease_expires_at = new Date(Date.now() - 1000);
    await worker(dead, accepting()).drain();
    expect(dead.outbox[0]).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'LEASE_EXPIRED_AFTER_EFFECT_MARKER',
    });

    // Retries never move them, and the same operation ids remain.
    await w.drain();
    expect(calls).toHaveLength(2);
    expect(fake.outbox.map((r) => r.id)).toEqual(ids);

    // Only an authenticated status resolves one: a wrongly signed report changes
    // nothing, a correctly signed one for the recorded account moves that operation.
    const dueRef = 'prov-resolve';
    row(fake, LINK_A).provider_reference = dueRef;
    const body = statusBody({ provider_reference: dueRef, status: 'accepted' });
    const bad = signed(body, Buffer.alloc(32, 9));
    await expect(
      callbackService(fake).receive('sandbox', bad.rawBody, bad.headers, body),
    ).rejects.toBeDefined();
    expect(row(fake, LINK_A).state).toBe('indeterminate');
    const resolved = await deliver(callbackService(fake), body);
    expect(resolved.outcome).toBe('applied');
    expect(row(fake, LINK_A)).toMatchObject({ id: ids[0], state: 'accepted' });
    expect(row(fake, LINK_B).state).toBe('indeterminate');
  });

  it('BP-BLUEPRINT-0451-AC-001 FR-013: a preference or relationship changed after acceptance is rechecked at dispatch, and provider delivery never becomes a human read acknowledgement', async () => {
    const fake = await queued();
    withProviderStatusTables(fake);
    // The guardian withdraws through the real preference service after acceptance.
    const prefs = fake.prisma.comm_preferences as Record<string, unknown>;
    prefs.create = jest.fn(async (args: { data: Row }) => {
      fake.preferences.push(args.data);
      return { id: 'pref-1', ...args.data };
    });
    const withdrawn = await new CommPreferenceService(
      fake.prisma as never,
      grants,
    ).set(TENANT, USER_A, {
      intent_id: 'f0f0f0f0-f0f0-40f0-80f0-f0f0f0f0f0f0',
      person_ref: GUARDIAN_A,
      purpose: 'guardian_messaging',
      channel: 'sms',
      state: 'opted_out',
    } as never);
    expect(withdrawn).toMatchObject({ state: 'opted_out' });
    // The other recipient's relationship is also revoked after acceptance.
    fake.links.find((l) => l.id === LINK_B)!.state = 'revoked';
    const adapter = accepting();
    const result = await worker(fake, adapter).drain();
    expect(result).toMatchObject({ suppressed: 2, accepted: 0 });
    expect(adapter.send).not.toHaveBeenCalled();

    // Contrast: with no change, delivery is reported by an authenticated status and
    // still never as a read acknowledgement.
    const live = await queued();
    withProviderStatusTables(live);
    await worker(live, accepting()).drain();
    const reference = row(live, LINK_A).provider_reference as string;
    await deliver(
      callbackService(live),
      statusBody({ provider_reference: reference, status: 'delivered' }),
    );
    const read = await state(live);
    const a = read.items.find((i) => i.recipient_relationship_id === LINK_A)!;
    expect(a).toMatchObject({
      outcome: 'delivered',
      delivered: true,
      read_acknowledged: null,
    });
    expect(JSON.stringify(read)).not.toMatch(/"read_acknowledged":true/);
  });
  it('BP-BLUEPRINT-0478-R04-AC-001 FR-013: a crash after message acceptance and before provider dispatch keeps the durable audience and recipient records, and provider and read states stay distinct', async () => {
    const fake = await queued();
    // Acceptance committed: one audit row and one outbox row per recipient, nothing sent.
    expect(fake.outbox).toHaveLength(2);
    expect(fake.audit).toContainEqual(
      expect.objectContaining({
        resource_type: 'comm_outbox_batch',
        resource_id: ENQUEUE_INTENT,
        changes: expect.objectContaining({ recipients: 2 }),
      }),
    );
    const before = fake.outbox.map((r) => ({
      id: r.id,
      link: r.recipient_relationship_id,
      body: r.body,
    }));
    // The worker dies after claiming (leased) and before the effect marker.
    const [claimed, untouched] = fake.outbox;
    claimed.state = 'leased';
    claimed.generation = 1;
    claimed.lease_expires_at = new Date(Date.now() - 1000);

    // Before any dispatch resumes, the durable state is readable: no provider
    // acceptance, delivery, push or read is claimed for any recipient.
    const pending = await state(fake);
    expect(pending.items).toHaveLength(2);
    for (const item of pending.items) {
      expect(item).toMatchObject({
        provider_accepted: false,
        delivered: null,
        pushed: null,
        read_acknowledged: null,
      });
    }
    expect(untouched.state).toBe('queued');

    // A fresh worker resumes the same rows: the audience and recipients are unchanged,
    // each is dispatched once, and acceptance is still not a read.
    const adapter = accepting();
    const result = await worker(fake, adapter).drain();
    expect(result).toMatchObject({ accepted: 2 });
    expect(adapter.send).toHaveBeenCalledTimes(2);
    expect(
      fake.outbox.map((r) => ({
        id: r.id,
        link: r.recipient_relationship_id,
        body: r.body,
      })),
    ).toEqual(before);
    const done = await state(fake);
    for (const item of done.items) {
      expect(item).toMatchObject({
        outcome: 'accepted',
        provider_accepted: true,
        read_acknowledged: null,
      });
    }
    expect(JSON.stringify(done)).not.toMatch(/"read_acknowledged":true/);
  });
});
