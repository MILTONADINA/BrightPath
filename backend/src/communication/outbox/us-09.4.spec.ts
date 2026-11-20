import { CommOutboxService } from './comm-outbox.service';
import {
  CommOutboxWorkerService,
  type CommSmsOutboxAdapterSource,
} from './comm-outbox-worker.service';
import { CommDispatchStateService } from './comm-dispatch-state.service';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  ACTOR,
  ENQUEUE_INTENT,
  GUARDIAN_A,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  LINK_B,
  SCHOOL,
  TENANT,
  buildFake,
  type Fake,
  type FakeOptions,
} from './comm-outbox-fake.spec-helper';
import {
  ACCOUNT,
  callbackService,
  deliver,
  statusBody,
  withProviderStatusTables,
} from '../provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 US-09.4: deliver through one provider operation with one
 * truthful outcome. Independent test: revoke a relationship while a job is queued and
 * the provider effect is suppressed; lose the response after provider acceptance and
 * no resend occurs, and authenticated status resolves the same operation; provider
 * acceptance never becomes read. Covers BP-BLUEPRINT-0286-R02, -0288-R01, -0287-R01,
 * -0301-R02, -0320-R03, -0451, -0478-R04/R05, BP-COMMS-RECIPIENT-LINK-AC-001,
 * BP-COMMS-PREFERENCE-AC-001. Written, not run (owner order 2026-11-10).
 */

const grants = { isGranted: async () => true };

function sandbox(
  impl: () => Promise<{
    accepted: boolean;
    providerReference: string;
    cost?: string;
  }>,
): SmsProviderAdapter & { send: jest.Mock } {
  return { provider: 'sandbox', send: jest.fn(impl) };
}

function worker(fake: Fake, adapter: SmsProviderAdapter) {
  const source: CommSmsOutboxAdapterSource = {
    current: () => adapter,
    accountRef: () => ACCOUNT,
  };
  return new CommOutboxWorkerService(fake.prisma as never, source);
}

async function queued(options: FakeOptions = {}): Promise<Fake> {
  const fake = buildFake(options);
  await new CommOutboxService(fake.prisma as never, grants).enqueue(
    TENANT,
    ACTOR,
    {
      intent_id: ENQUEUE_INTENT,
      organization_id: SCHOOL,
      purpose: 'guardian_messaging',
      body: 'Meeting at 9 tomorrow',
      learner_refs: [LEARNER_A, LEARNER_B],
    },
  );
  return fake;
}

const byLink = (fake: Fake, link: string) =>
  fake.outbox.find((row) => row.recipient_relationship_id === link)!;

function readState(fake: Fake) {
  return new CommDispatchStateService(fake.prisma as never, grants).read(
    TENANT,
    ACTOR,
    ENQUEUE_INTENT,
    { organization_id: SCHOOL },
  );
}

describe('US-09.4', () => {
  describe('revoke a relationship or opt out while a job is queued', () => {
    it('suppresses the provider effect for the revoked recipient only', async () => {
      const fake = await queued();
      fake.links.find((l) => l.id === LINK_A)!.state = 'revoked';
      const adapter = sandbox(async () => ({
        accepted: true,
        providerReference: 'p-b',
      }));

      const result = await worker(fake, adapter).drain();

      expect(result).toMatchObject({ suppressed: 1, accepted: 1 });
      expect(adapter.send).toHaveBeenCalledTimes(1);
      expect(adapter.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ phone: '+255700000001' }),
      );
      expect(byLink(fake, LINK_A)).toMatchObject({
        state: 'suppressed',
        suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
      });
      expect(byLink(fake, LINK_A).released_at).toBeInstanceOf(Date);
    });

    it('suppresses the provider effect after an opt-out recorded while queued', async () => {
      const fake = await queued();
      fake.preferences.push({
        tenant_id: TENANT,
        person_ref: GUARDIAN_A,
        purpose: 'guardian_messaging',
        channel: 'sms',
        state: 'opted_out',
        effective_at: new Date(Date.now() - 1000),
        version: 1,
      });
      const adapter = sandbox(async () => ({
        accepted: true,
        providerReference: 'p-b',
      }));
      await worker(fake, adapter).drain();
      expect(byLink(fake, LINK_A).state).toBe('suppressed');
      expect(adapter.send).toHaveBeenCalledTimes(1);
    });

    it('suppresses every recipient when the school has not signed a quiet-hours policy', async () => {
      const fake = await queued({ quietHours: [] });
      const adapter = sandbox(async () => ({
        accepted: true,
        providerReference: 'p',
      }));
      const result = await worker(fake, adapter).drain();
      expect(result.suppressed).toBe(2);
      expect(adapter.send).not.toHaveBeenCalled();
      expect(byLink(fake, LINK_A).suppression_reason).toBe(
        'QUIET_HOURS_POLICY_NOT_SIGNED',
      );
    });

    it('defers (not suppresses) a row inside the school quiet window and holds its reservation', async () => {
      // A two-minute daily window in UTC that starts at the current minute, so now is
      // inside it for the whole case.
      const now = new Date();
      const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
      const fake = await queued({
        quietHours: [
          {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            channel: 'sms',
            version: 1,
            window_kind: 'daily',
            start_minute: minute,
            end_minute: (minute + 2) % 1440,
            timezone: 'UTC',
            effective_from: new Date('2000-01-01T00:00:00.000Z'),
            effective_to: null,
          },
        ],
      });
      const adapter = sandbox(async () => ({
        accepted: true,
        providerReference: 'p',
      }));
      const result = await worker(fake, adapter).drain();

      expect(adapter.send).not.toHaveBeenCalled();
      expect(result.deferred).toBe(2);
      const row = byLink(fake, LINK_A);
      expect(row.state).toBe('queued');
      expect(row.not_before).toBeInstanceOf(Date);
      expect((row.not_before as Date).getTime()).toBeGreaterThan(now.getTime());
      expect(row.released_at).toBeNull();
      expect(fake.audit).toContainEqual(
        expect.objectContaining({
          resource_id: row.id,
          changes: expect.objectContaining({ reason: 'QUIET_HOURS_DEFERRED' }),
        }),
      );
    });
  });

  describe('lose the response after provider acceptance', () => {
    it('keeps the same operation indeterminate, never resends, and authenticated status resolves it', async () => {
      const fake = await queued();
      withProviderStatusTables(fake);
      // The provider accepts, but the acceptance evidence fails to commit: the response
      // is effectively lost to the store.
      const acceptances = fake.prisma.communication_provider_acceptances as {
        create: jest.Mock;
      };
      acceptances.create.mockImplementation(async () => {
        throw new Error('connection reset after provider accepted');
      });
      let n = 0;
      const adapter = sandbox(async () => {
        n += 1;
        return { accepted: true, providerReference: `prov-${n}` };
      });
      const w = worker(fake, adapter);

      const first = await w.drain();
      expect(first.indeterminate).toBe(2);
      const row = byLink(fake, LINK_A);
      expect(row).toMatchObject({
        state: 'indeterminate',
        suppression_reason: 'ACCEPTANCE_NOT_RECORDED',
        provider: 'sandbox',
        provider_account_ref: ACCOUNT,
      });
      const operation = row.id;
      const reference = row.provider_reference as string;

      // Retry drains: the indeterminate rows are never claimed again.
      const second = await w.drain();
      expect(second.claimed).toBe(0);
      expect(adapter.send).toHaveBeenCalledTimes(2);

      // Authenticated status resolves the same operation (same row, same reference).
      const result = await deliver(
        callbackService(fake),
        statusBody({ provider_reference: reference, status: 'accepted' }),
      );
      expect(result.outcome).toBe('applied');
      expect(byLink(fake, LINK_A)).toMatchObject({
        id: operation,
        state: 'accepted',
        provider_reference: reference,
      });
      expect(adapter.send).toHaveBeenCalledTimes(2);
    });

    it('a thrown provider call (connection loss, process death) stays indeterminate and is not resent', async () => {
      const fake = await queued();
      const adapter = sandbox(async () => {
        throw new Error('socket hang up');
      });
      const w = worker(fake, adapter);
      await w.drain();
      await w.drain();
      expect(adapter.send).toHaveBeenCalledTimes(2);
      expect(byLink(fake, LINK_A)).toMatchObject({
        state: 'indeterminate',
        suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
      });
      expect(byLink(fake, LINK_A).released_at).toBeNull();
    });

    it('a malformed provider response stays indeterminate, never accepted', async () => {
      const fake = await queued();
      const adapter = sandbox(
        async () => ({ accepted: true, providerReference: undefined }) as never,
      );
      await worker(fake, adapter).drain();
      expect(byLink(fake, LINK_B).state).toBe('indeterminate');
    });
  });

  describe('provider acceptance never becomes read', () => {
    it('reports accepted, then delivered only from an authenticated report, and never read', async () => {
      const fake = await queued();
      withProviderStatusTables(fake);
      let n = 0;
      const adapter = sandbox(async () => {
        n += 1;
        return { accepted: true, providerReference: `prov-${n}` };
      });
      await worker(fake, adapter).drain();

      const afterAccept = await readState(fake);
      for (const item of afterAccept.items) {
        expect(item).toMatchObject({
          outcome: 'accepted',
          provider_accepted: true,
          delivered: null,
          pushed: null,
          read_acknowledged: null,
        });
      }

      const reference = byLink(fake, LINK_A).provider_reference as string;
      await deliver(
        callbackService(fake),
        statusBody({ provider_reference: reference, status: 'delivered' }),
      );
      const afterDelivery = await readState(fake);
      const a = afterDelivery.items.find(
        (i) => i.recipient_relationship_id === LINK_A,
      )!;
      expect(a).toMatchObject({
        outcome: 'delivered',
        delivered: true,
        read_acknowledged: null,
      });
      expect(JSON.stringify(afterDelivery)).not.toMatch(
        /"read_acknowledged":true/,
      );
    });
  });
});

describe('feature-09 FR-012 preference acceptance scenarios', () => {
  const okSend = () =>
    sandbox(async () => ({ accepted: true, providerReference: 'p-ok' }));

  it('BP-BLUEPRINT-0286-R01-AC-001 FR-012: revoking a relationship or opting out of this purpose while queued suppresses the provider effect for exactly that recipient', async () => {
    const fake = await queued();
    fake.links.find((l) => l.id === LINK_B)!.state = 'revoked';
    fake.preferences.push({
      tenant_id: TENANT,
      person_ref: GUARDIAN_A,
      purpose: 'guardian_messaging',
      channel: 'sms',
      state: 'opted_out',
      effective_at: new Date(Date.now() - 1000),
      version: 1,
    });
    const adapter = okSend();
    const result = await worker(fake, adapter).drain();
    expect(result).toMatchObject({ suppressed: 2, accepted: 0 });
    expect(adapter.send).not.toHaveBeenCalled();
    expect(byLink(fake, LINK_A).suppression_reason).toBe(
      'PREFERENCE_OPTED_OUT',
    );
    expect(byLink(fake, LINK_B).suppression_reason).toBe(
      'RELATIONSHIP_NOT_CURRENT',
    );
  });

  it('BP-BLUEPRINT-0295-R01-AC-001 FR-012: a marketing opt-out does not define the guardian-messaging policy, and a queued message cannot select paid SMS when the effect-time policy excludes it', async () => {
    const fake = await queued();
    fake.preferences.push({
      tenant_id: TENANT,
      person_ref: GUARDIAN_A,
      purpose: 'marketing',
      channel: 'sms',
      state: 'opted_out',
      effective_at: new Date(Date.now() - 1000),
      version: 1,
    });
    // The paid-SMS policy is withdrawn after enqueue: the effect-time budget excludes it.
    fake.budgets.length = 0;
    const adapter = okSend();
    const result = await worker(fake, adapter).drain();
    expect(adapter.send).not.toHaveBeenCalled();
    expect(result.suppressed).toBe(2);
    // The marketing opt-out is not the reason: the budget policy is.
    expect(byLink(fake, LINK_A).suppression_reason).toBe('BUDGET_NOT_CURRENT');
    expect(byLink(fake, LINK_A).suppression_reason).not.toBe(
      'PREFERENCE_OPTED_OUT',
    );

    // With the policy in place the same marketing opt-out suppresses nothing.
    const allowed = await queued();
    allowed.preferences.push({
      tenant_id: TENANT,
      person_ref: GUARDIAN_A,
      purpose: 'marketing',
      channel: 'sms',
      state: 'opted_out',
      effective_at: new Date(Date.now() - 1000),
      version: 1,
    });
    const okAdapter = okSend();
    expect(await worker(allowed, okAdapter).drain()).toMatchObject({
      accepted: 2,
    });
  });

  it('BP-BLUEPRINT-0346-R02-AC-001 FR-012: a stored number is not directory membership, and a changed purpose or quiet-hours policy changes dispatch only through the current contract', async () => {
    // The guardian keeps a stored number, but the relationship purpose changed.
    const moved = await queued();
    moved.links.find((l) => l.id === LINK_A)!.purpose = 'fees_reminders';
    const adapterA = okSend();
    await worker(moved, adapterA).drain();
    expect(byLink(moved, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(adapterA.send).toHaveBeenCalledTimes(1);
    expect(adapterA.send).not.toHaveBeenCalledWith(
      expect.objectContaining({ phone: '+255700000001' }),
    );

    // Quiet-hours eligibility changes before dispatch: the row is deferred, not sent.
    const now = new Date();
    const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
    const quiet = await queued();
    quiet.quietHours.length = 0;
    quiet.quietHours.push({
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
    });
    const adapterB = okSend();
    const result = await worker(quiet, adapterB).drain();
    expect(adapterB.send).not.toHaveBeenCalled();
    expect(result.deferred).toBe(2);
    expect(byLink(quiet, LINK_A).state).toBe('queued');
  });
});
