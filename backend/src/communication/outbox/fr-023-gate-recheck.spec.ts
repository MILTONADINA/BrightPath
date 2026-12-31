import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { CommDispatchStateController } from './comm-dispatch-state.controller';
import { CommDispatchAcceptController } from './comm-dispatch-accept.controller';
import {
  referenceFixture,
  REQUEST,
} from './comm-dispatch-reference.spec-helper';
import { CommOutboxWorkerService } from './comm-outbox-worker.service';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  ACTOR,
  ENQUEUE_INTENT,
  GUARDIAN_A,
  LINK_A,
  LINK_B,
  SCHOOL,
  TENANT,
  USER_A,
  USER_B,
  type Fake,
  type Row,
} from './comm-outbox-fake.spec-helper';
import {
  ACCOUNT,
  PROVIDER,
  callbackService,
  deliver,
  statusBody,
  withProviderStatusTables,
} from '../provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001; acceptance
 * BP-BLUEPRINT-0301-R02-AC-001 and BP-BLUEPRINT-0478-R04-AC-001). Message and
 * audience acceptance, with its audit and outbox rows, commits before dispatch;
 * the worker claims with a lease and compare-and-set, keeps an ambiguous effect
 * indeterminate (operation-specific retry and reconciliation, never a blind
 * resend), and rechecks every mutable gate the row lists (relationship,
 * preference, quiet hours, budget, entitlement, block, restriction) immediately
 * before the provider effect, so a gate that turned refusing after acceptance
 * stops the send. Real CommOutboxService, CommOutboxWorkerService and
 * recheckOutboxRow; only the database (in-memory fake) and the provider adapter
 * are doubles.
 */

const REPORT = 'e1e1e1e1-e1e1-41e1-81e1-e1e1e1e1e1e1';
const STEP = 'e2e2e2e2-e2e2-42e2-82e2-e2e2e2e2e2e2';
const SECOND_RECORD = 'e3e3e3e3-e3e3-43e3-83e3-e3e3e3e3e3e3';

function adapter(
  impl: () => Promise<{ accepted: boolean; providerReference: string }>,
): SmsProviderAdapter & { send: jest.Mock } {
  return { provider: 'sandbox', send: jest.fn(impl) } as never;
}
const accepting = () => {
  let n = 0;
  return adapter(async () => ({
    accepted: true,
    providerReference: `prov-${(n += 1)}`,
  }));
};

// The adapter sends from one named provider account (FR-013 account provenance), so an
// indeterminate row names the account whose authenticated status alone resolves it.
type DispatchFake = Awaited<ReturnType<typeof referenceFixture>>;
const worker = (fake: DispatchFake, a: SmsProviderAdapter) =>
  new CommOutboxWorkerService(
    fake.db,
    {
      current: () => a,
      accountRef: () => ACCOUNT,
    },
    { isGranted: async () => true },
  );

async function accepted(): Promise<DispatchFake> {
  const fake = await referenceFixture();
  await fake.service.accept(TENANT, ACTOR, {
    ...REQUEST,
    intent_id: ENQUEUE_INTENT,
  });
  return fake;
}

const row = (fake: Fake, link: string): Row =>
  fake.outbox.find((r) => r.recipient_relationship_id === link)!;

/** Moderation tables for the restriction gate: one message-scope restriction. */
function withRestriction(fake: Fake, messageId: string): void {
  const restrictions: Row[] = [
    {
      tenant_id: TENANT,
      scope: 'message',
      message_id: messageId,
      report_id: REPORT,
      step_id: STEP,
      starts_at: new Date(Date.now() - 60_000),
      expires_at: new Date(Date.now() + 3_600_000),
    },
  ];
  fake.prisma.comm_moderation_restrictions = {
    findMany: jest.fn(
      async ({
        where,
      }: {
        where: {
          tenant_id: string;
          scope: string;
          message_id: { in: string[] };
          starts_at: { lte: Date };
          expires_at: { gt: Date };
        };
      }) =>
        restrictions.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.scope === where.scope &&
            where.message_id.in.includes(r.message_id as string) &&
            (r.starts_at as Date) <= where.starts_at.lte &&
            (r.expires_at as Date) > where.expires_at.gt,
        ),
    ),
  };
  fake.prisma.comm_moderation_steps = {
    findMany: jest.fn(async () => [
      { id: STEP, report_id: REPORT, seq: 1, kind: 'RESTRICTION' },
    ]),
  };
}

/**
 * Turns one gate refusing for LINK_A after acceptance, drains, and returns the
 * outcome. LINK_B stays admissible, so it shows the gate refused only its row.
 */
async function refuseAfterAcceptance(
  turn: (fake: Fake) => void,
): Promise<{ fake: Fake; send: jest.Mock }> {
  const fake = await accepted();
  turn(fake);
  const sandbox = accepting();
  await worker(fake, sandbox).drain();
  return { fake, send: sandbox.send };
}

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

describe('feature-09 FR-023 durable acceptance, lease/CAS dispatch and effect-time gate recheck', () => {
  // The actual reference-based acceptance path now supplies every message id.
  // Database/provider doubles prove the effect-time gates here. Real PostgreSQL
  // and process death are proved by comm-outbox-worker-death.postgres.integration.spec.ts;
  // neither file establishes live-provider or release evidence.
  it('BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 FR-023 acceptance, lease/CAS, authenticated reconciliation and every mutable gate through the real dispatch acceptance service (paired with the real-PostgreSQL worker-death row proof)', async () => {
    // 1. Durable acceptance before dispatch: the outbox rows and the acceptance audit
    // fact are written in the one acceptance transaction; no provider is called.
    const fake = await accepted();
    const sandbox = accepting();
    expect(fake.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(fake.outbox.map((r) => r.state)).toEqual(['queued', 'queued']);
    expect(fake.audit).toContainEqual(
      expect.objectContaining({
        action: 'CREATE',
        resource_type: 'comm_message_dispatch',
        resource_id: ENQUEUE_INTENT,
      }),
    );
    expect(sandbox.send).not.toHaveBeenCalled();

    // 2. Lease and compare-and-set: two workers draining at once claim each row once
    // and produce exactly one provider effect per recipient.
    await Promise.all([
      worker(fake, sandbox).drain(),
      worker(fake, sandbox).drain(),
    ]);
    expect(sandbox.send).toHaveBeenCalledTimes(2);
    expect(fake.outbox.map((r) => r.state)).toEqual(['accepted', 'accepted']);
    const claimSql = (fake.prisma.$queryRaw as jest.Mock).mock.calls
      .map(([arg]) => (arg as { sql?: string }).sql ?? '')
      .find((sql) => sql.includes('WITH picked'));
    expect(claimSql).toContain('FOR UPDATE SKIP LOCKED');
    expect(claimSql).toContain('generation = o.generation + 1');
    // The claim hands the recheck the row's message, so the restriction gate below
    // is reachable from a real claim, not only from a hand-built row.
    expect(claimSql).toContain('o.message_id');

    // 3. Operation-specific retry and reconciliation: an ambiguous provider outcome
    // stays indeterminate and a later drain never resends it.
    const ambiguous = await accepted();
    withProviderStatusTables(ambiguous);
    const timeout = adapter(async () => {
      throw new Error('ETIMEDOUT');
    });
    await worker(ambiguous, timeout).drain();
    await worker(ambiguous, timeout).drain();
    expect(timeout.send).toHaveBeenCalledTimes(2);
    expect(row(ambiguous, LINK_A)).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
      provider: PROVIDER,
      provider_account_ref: ACCOUNT,
    });

    // Reconciliation is not an effect: the provider call already happened or not, so
    // no gate can stop it any more and none is consulted. Gates turned refusing after
    // the possible effect (A's relationship revoked, B blocks the sender) must not
    // cause a resend and must not falsify the provider's own answer.
    ambiguous.links.find((l) => l.id === LINK_A)!.state = 'revoked';
    ambiguous.blocks.push({
      tenant_id: TENANT,
      state: 'active',
      blocker_id: USER_B,
      blockee_id: ACTOR,
    });
    const callbacks = callbackService(ambiguous);
    const effectA = row(ambiguous, LINK_A).effect_id as string;
    const effectB = row(ambiguous, LINK_B).effect_id as string;
    // An unauthenticated status (wrong signature) resolves nothing.
    await expect(
      deliver(
        callbacks,
        statusBody({ event_ref: 'evt-forged', client_reference: effectA }),
        Buffer.alloc(32, 9),
      ),
    ).rejects.toThrow('COMM_PROVIDER_CALLBACK_UNVERIFIED');
    expect(row(ambiguous, LINK_A).state).toBe('indeterminate');
    // The authenticated status of the same operation (same account, echoed effect id)
    // resolves it: A was accepted by the provider, B was rejected.
    await expect(
      deliver(
        callbacks,
        statusBody({
          event_ref: 'evt-a',
          provider_reference: 'prov-late-a',
          client_reference: effectA,
          status: 'accepted',
        }),
      ),
    ).resolves.toEqual({ outcome: 'applied' });
    await expect(
      deliver(
        callbacks,
        statusBody({
          event_ref: 'evt-b',
          provider_reference: 'prov-late-b',
          client_reference: effectB,
          status: 'rejected',
        }),
      ),
    ).resolves.toEqual({ outcome: 'applied' });
    expect(row(ambiguous, LINK_A)).toMatchObject({
      state: 'accepted',
      provider_reference: 'prov-late-a',
      suppression_reason: 'RESOLVED_BY_AUTHENTICATED_STATUS',
    });
    expect(ambiguous.acceptances).toContainEqual(
      expect.objectContaining({ provider_reference: 'prov-late-a' }),
    );
    expect(row(ambiguous, LINK_B)).toMatchObject({
      state: 'failed',
      suppression_reason: 'RESOLVED_BY_AUTHENTICATED_STATUS',
    });
    expect(row(ambiguous, LINK_B).released_at).toBeInstanceOf(Date);
    // Resolved rows are final: no later drain sends either recipient anything.
    const afterResolve = accepting();
    await worker(ambiguous, afterResolve).drain();
    expect(afterResolve.send).not.toHaveBeenCalled();
    expect(timeout.send).toHaveBeenCalledTimes(2);

    // Process death after the effect marker: the worker marked A dispatching and called
    // the provider, then its lease ran out (the clock passed lease_expires_at). The next
    // worker turns the row indeterminate instead of requeueing it, the dead worker's
    // late answer cannot complete it (CAS on generation), and only the authenticated
    // status resolves it, with no second provider call even though a gate now refuses.
    const dying = await accepted();
    withProviderStatusTables(dying);
    let started: () => void = () => undefined;
    const inFlight = new Promise<void>((resolve) => (started = resolve));
    let answer: (v: {
      accepted: boolean;
      providerReference: string;
    }) => void = () => undefined;
    let calls = 0;
    const hung = adapter(() => {
      calls += 1;
      if (calls > 1) {
        return Promise.resolve({
          accepted: true,
          providerReference: `prov-live-${calls}`,
        });
      }
      started();
      return new Promise((resolve) => (answer = resolve));
    });
    const firstDrain = worker(dying, hung).drain();
    await inFlight;
    const marked = row(dying, LINK_A);
    expect(marked).toMatchObject({ state: 'dispatching', provider: PROVIDER });
    marked.lease_expires_at = new Date(Date.now() - 1000);
    dying.blocks.push({
      tenant_id: TENANT,
      state: 'active',
      blocker_id: USER_A,
      blockee_id: ACTOR,
    });
    const nextWorker = accepting();
    await worker(dying, nextWorker).drain();
    expect(marked).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'LEASE_EXPIRED_AFTER_EFFECT_MARKER',
    });
    answer({ accepted: true, providerReference: 'prov-dead-a' });
    await firstDrain;
    expect(marked.state).toBe('indeterminate');
    await worker(dying, nextWorker).drain();
    expect(nextWorker.send).not.toHaveBeenCalled();
    await expect(
      deliver(
        callbackService(dying),
        statusBody({
          event_ref: 'evt-dead-a',
          provider_reference: 'prov-dead-a',
          client_reference: marked.effect_id as string,
          status: 'accepted',
        }),
      ),
    ).resolves.toEqual({ outcome: 'applied' });
    expect(marked).toMatchObject({
      state: 'accepted',
      provider_reference: 'prov-dead-a',
      suppression_reason: 'RESOLVED_BY_AUTHENTICATED_STATUS',
    });
    // One provider call per recipient in total: A's in-flight call and B's live one.
    expect(hung.send).toHaveBeenCalledTimes(2);
    expect(nextWorker.send).not.toHaveBeenCalled();

    // 4. Every mutable gate the row lists, each turned refusing after acceptance.
    // Relationship: revoked while queued.
    const relationship = await refuseAfterAcceptance((f) => {
      f.links.find((l) => l.id === LINK_A)!.state = 'revoked';
    });
    expect(row(relationship.fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(row(relationship.fake, LINK_B).state).toBe('accepted');
    expect(relationship.send).toHaveBeenCalledTimes(1);

    // Preference: an opt-out for this purpose and channel recorded while queued.
    const preference = await refuseAfterAcceptance((f) => {
      f.preferences.push({
        tenant_id: TENANT,
        person_ref: GUARDIAN_A,
        purpose: 'guardian_messaging',
        channel: 'sms',
        state: 'opted_out',
        effective_at: new Date(Date.now() - 1000),
        version: 1,
      });
    });
    expect(row(preference.fake, LINK_A).suppression_reason).toBe(
      'PREFERENCE_OPTED_OUT',
    );
    expect(preference.send).toHaveBeenCalledTimes(1);

    // Quiet hours: the school's window now covers dispatch time; nothing is sent and
    // the row waits for the window end, then is rechecked in full again.
    const quiet = await refuseAfterAcceptance((f) => {
      f.quietHours.splice(0, f.quietHours.length, quietNow());
    });
    const deferred = row(quiet.fake, LINK_A);
    expect(deferred.state).toBe('queued');
    expect((deferred.not_before as Date).getTime()).toBeGreaterThan(Date.now());
    expect(quiet.fake.audit).toContainEqual(
      expect.objectContaining({
        resource_id: deferred.id,
        changes: expect.objectContaining({ reason: 'QUIET_HOURS_DEFERRED' }),
      }),
    );
    expect(quiet.send).not.toHaveBeenCalled();

    // Budget: no budget covers dispatch time any more.
    const budget = await refuseAfterAcceptance((f) => {
      f.budgets.splice(0, f.budgets.length);
    });
    expect(row(budget.fake, LINK_A).suppression_reason).toBe(
      'BUDGET_NOT_CURRENT',
    );
    expect(budget.send).not.toHaveBeenCalled();

    // Entitlement: the plan no longer admits a send.
    const entitlement = await refuseAfterAcceptance((f) => {
      f.entitlement.allowed = false;
    });
    expect(row(entitlement.fake, LINK_A).suppression_reason).toBe(
      'SMS_NOT_ENTITLED',
    );
    expect(entitlement.send).not.toHaveBeenCalled();

    // Block: the recipient blocked the sender while queued.
    const block = await refuseAfterAcceptance((f) => {
      f.blocks.push({
        tenant_id: TENANT,
        state: 'active',
        blocker_id: USER_A,
        blockee_id: ACTOR,
      });
    });
    expect(row(block.fake, LINK_A).suppression_reason).toBe(
      'RECIPIENT_BLOCKED',
    );
    expect(block.send).toHaveBeenCalledTimes(1);

    // Restriction: the row's message came under a moderation restriction in force.
    const restriction = await refuseAfterAcceptance((f) => {
      withRestriction(f, row(f, LINK_A).message_id as string);
    });
    expect(row(restriction.fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'MODERATION_RESTRICTED',
    });
    expect(row(restriction.fake, LINK_B).state).toBe('suppressed');
    expect(restriction.send).not.toHaveBeenCalled();

    // 5. A retry effect is rechecked too: a worker died before the effect marker, the
    // relationship was revoked meanwhile, and the reclaimed row is suppressed.
    const retry = await accepted();
    const dead = row(retry, LINK_A);
    dead.state = 'leased';
    dead.generation = 1;
    dead.lease_expires_at = new Date(Date.now() - 1000);
    retry.links.find((l) => l.id === LINK_A)!.state = 'revoked';
    const retrySandbox = accepting();
    await worker(retry, retrySandbox).drain();
    expect(dead).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(retrySandbox.send).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0478-R04-AC-001 FR-023 NOT_PROVEN (route-shape check only; row proof is in the companion behavioural specs): the state controller remains GET-only and the distinct acceptance controller declares POST', () => {
    const proto: object = CommDispatchStateController.prototype;
    const routes = Object.getOwnPropertyNames(proto)
      .map(
        (name): unknown => Object.getOwnPropertyDescriptor(proto, name)?.value,
      )
      .filter(
        (fn): fn is object =>
          typeof fn === 'function' &&
          Reflect.getMetadata(METHOD_METADATA, fn) !== undefined,
      )
      .map((fn) => [
        Reflect.getMetadata(PATH_METADATA, CommDispatchStateController),
        Reflect.getMetadata(METHOD_METADATA, fn),
      ]);
    expect(routes).toEqual([['communication/dispatches', RequestMethod.GET]]);
    expect(
      Reflect.getMetadata(
        METHOD_METADATA,
        CommDispatchAcceptController.prototype.accept,
      ),
    ).toBe(RequestMethod.POST);
  });

  it('FR-012 a parent who refused communication consent for that learner is not sent to', async () => {
    const { fake, send } = await refuseAfterAcceptance((turned) => {
      turned.parentalConsents[0].granted = false;
    });
    expect(row(fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RECIPIENT_OPTED_OUT',
    });
    expect(row(fake, LINK_B).state).toBe('accepted');
    expect(send).toHaveBeenCalledTimes(1);
  });

  /** A second guardian record bound to parent A's account. */
  const secondRecord = (sms_opt_in: boolean): Row => ({
    id: SECOND_RECORD,
    tenant_id: TENANT,
    user_id: USER_A,
    phone_primary: '+255700000003',
    sms_opt_in,
  });

  it.each<[string, (fake: Fake) => void, string]>([
    [
      'a parent who never answered the communication consent',
      (fake) => fake.parentalConsents.splice(0, 1),
      'RECIPIENT_OPTED_OUT',
    ],
    [
      'SMS opt-in off on another guardian record of the account',
      (fake) => fake.guardians.push(secondRecord(false)),
      'RECIPIENT_OPTED_OUT',
    ],
    [
      'an opted-out preference on another guardian record of the account',
      (fake) => {
        fake.guardians.push(secondRecord(true));
        fake.preferences.push({
          tenant_id: TENANT,
          person_ref: SECOND_RECORD,
          purpose: fake.outbox[0].purpose,
          channel: 'sms',
          state: 'opted_out',
          version: 1,
          effective_at: new Date('2020-01-01T00:00:00Z'),
        });
      },
      'PREFERENCE_OPTED_OUT',
    ],
  ])('FR-012 FR-030 suppresses %s', async (_name, turn, reason) => {
    const { fake, send } = await refuseAfterAcceptance(turn);
    expect(row(fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: reason,
    });
    expect(row(fake, LINK_B).state).toBe('accepted');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
