import { CommOutboxService } from './comm-outbox.service';
import {
  CommOutboxWorkerService,
  type CommSmsOutboxAdapterSource,
} from './comm-outbox-worker.service';
import { CommOutboxDrainController } from './comm-outbox-drain.controller';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  ACTOR,
  ENQUEUE_INTENT,
  GUARDIAN_A,
  LEARNER_A,
  LEARNER_B,
  LINK_A,
  SCHOOL,
  TENANT,
  USER_A,
  USER_B,
  activeLink,
  buildFake,
  type Fake,
  type FakeOptions,
} from './comm-outbox-fake.spec-helper';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001): the worker claims with
 * a lease, rechecks every mutable gate, marks the effect and completes by
 * compare-and-set. FR-015 (BP-COMMS-RECIPIENT-LINK-AC-001): the relationship is
 * rechecked for the row's purpose and interval before the effect. FR-012: an opt-out
 * suppresses the provider effect. US-09.1: a block suppresses only that recipient.
 * The sandbox adapter below is the only provider; no live key exists.
 */

type Outcome = { accepted: boolean; providerReference: string };

function sandbox(
  outcome: Outcome | Error,
): SmsProviderAdapter & { send: jest.Mock } {
  return {
    provider: 'sandbox',
    send: jest.fn(async () => {
      if (outcome instanceof Error) throw outcome;
      return {
        ...outcome,
        statusText: outcome.accepted ? 'Success' : 'Rejected',
      };
    }),
  };
}

async function queued(options: FakeOptions = {}) {
  const fake = buildFake(options);
  const svc = new CommOutboxService(fake.prisma as never, {
    isGranted: async () => true,
  });
  await svc.enqueue(TENANT, ACTOR, {
    intent_id: ENQUEUE_INTENT,
    organization_id: SCHOOL,
    purpose: 'guardian_messaging',
    body: 'Meeting at 9 tomorrow',
    learner_refs: [LEARNER_A, LEARNER_B],
  });
  return fake;
}

function worker(fake: Fake, adapter: SmsProviderAdapter | null) {
  const source: CommSmsOutboxAdapterSource = { current: () => adapter };
  return new CommOutboxWorkerService(fake.prisma as never, source);
}

const byLink = (fake: Fake, link: string) =>
  fake.outbox.find((row) => row.recipient_relationship_id === link);

describe('FR-023 dispatch worker: lease, effect marker and compare-and-set', () => {
  it('claims nothing and changes no row when no provider is configured', async () => {
    const fake = await queued();
    const result = await worker(fake, null).drain();

    expect(result.providerConfigured).toBe(false);
    expect(result.claimed).toBe(0);
    expect(fake.outbox.every((row) => row.state === 'queued')).toBe(true);
  });

  it('dispatches each recipient once through the adapter and records provider acceptance', async () => {
    const fake = await queued();
    const adapter = sandbox({ accepted: true, providerReference: 'ref-1' });
    const result = await worker(fake, adapter).drain();

    expect(result).toMatchObject({ claimed: 2, accepted: 2 });
    expect(adapter.send).toHaveBeenCalledTimes(2);
    expect(adapter.send).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+255700000001',
        message: 'Meeting at 9 tomorrow',
      }),
    );
    expect(fake.outbox.every((row) => row.state === 'accepted')).toBe(true);
    expect(fake.acceptances).toHaveLength(2);
    expect(
      fake.audit.filter((a) => a.resource_type === 'comm_outbox'),
    ).toHaveLength(2);
  });

  it('does not dispatch a row a second time on a later drain', async () => {
    const fake = await queued();
    const adapter = sandbox({ accepted: true, providerReference: 'ref-1' });
    const w = worker(fake, adapter);
    await w.drain();
    const second = await w.drain();

    expect(second.claimed).toBe(0);
    expect(adapter.send).toHaveBeenCalledTimes(2);
  });

  it('leaves a lease-losing worker with no provider effect when the CAS moves on', async () => {
    const fake = await queued();
    const adapter = sandbox({ accepted: true, providerReference: 'ref-1' });
    const outboxTable = fake.prisma.comm_outbox as { updateMany: jest.Mock };
    // Another worker bumped the generation after our claim: the effect-marker CAS fails.
    const realUpdate = outboxTable.updateMany.getMockImplementation();
    outboxTable.updateMany.mockImplementation(
      async (args: { where: Record<string, unknown> }) => {
        if (args.where.state === 'leased') return { count: 0 };
        return realUpdate?.(args);
      },
    );
    const result = await worker(fake, adapter).drain();

    expect(result.lostLease).toBe(2);
    expect(adapter.send).not.toHaveBeenCalled();
  });

  it('holds an indeterminate row with its reservation when the provider call throws, and never resends it', async () => {
    const fake = await queued();
    const adapter = sandbox(new Error('socket reset'));
    const w = worker(fake, adapter);
    const result = await w.drain();

    expect(result.indeterminate).toBe(2);
    const row = byLink(fake, LINK_A);
    expect(row).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
      released_at: null,
    });
    await w.drain();
    expect(adapter.send).toHaveBeenCalledTimes(2);
  });

  it('keeps an accepted response whose evidence could not be committed indeterminate, not delivered', async () => {
    const fake = await queued();
    (
      fake.prisma.communication_provider_acceptances as { create: jest.Mock }
    ).create.mockRejectedValue(new Error('write refused'));
    const result = await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'ref-9' }),
    ).drain();

    expect(result.indeterminate).toBe(2);
    expect(byLink(fake, LINK_A)).toMatchObject({
      state: 'indeterminate',
      suppression_reason: 'ACCEPTANCE_NOT_RECORDED',
    });
  });

  it('releases the reservation when the provider proves a refusal', async () => {
    const fake = await queued();
    const result = await worker(
      fake,
      sandbox({ accepted: false, providerReference: 'ref-0' }),
    ).drain();

    expect(result.failed).toBe(2);
    expect(byLink(fake, LINK_A)).toMatchObject({ state: 'failed' });
    expect(byLink(fake, LINK_A)?.released_at).toBeInstanceOf(Date);
  });

  it('moves a worker-death row to indeterminate when its lease expired after the effect marker, and requeues one that died before it', async () => {
    const fake = await queued();
    const [first, second] = fake.outbox;
    first.state = 'dispatching';
    first.lease_expires_at = new Date(Date.now() - 1000);
    second.state = 'leased';
    second.lease_expires_at = new Date(Date.now() - 1000);
    const adapter = sandbox({ accepted: true, providerReference: 'ref-2' });
    const result = await worker(fake, adapter).drain();

    expect(first.state).toBe('indeterminate');
    expect(first.suppression_reason).toBe('LEASE_EXPIRED_AFTER_EFFECT_MARKER');
    expect(result.accepted).toBe(1);
    expect(adapter.send).toHaveBeenCalledTimes(1);
    expect(second.state).toBe('accepted');
  });

  it('claims with a lease under SKIP LOCKED in one statement', async () => {
    const fake = await queued();
    await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    const claimSql = (fake.prisma.$queryRaw as jest.Mock).mock.calls
      .map(([arg]) => (arg as { sql?: string }).sql ?? '')
      .find((sql) => sql.includes('WITH picked'));
    expect(claimSql).toContain('FOR UPDATE SKIP LOCKED');
    expect(claimSql).toContain('generation = o.generation + 1');
  });

  it('is reachable through the cron-guarded drain route', async () => {
    const fake = await queued();
    const controller = new CommOutboxDrainController(
      worker(fake, sandbox({ accepted: true, providerReference: 'r' })),
    );
    await expect(controller.run()).resolves.toMatchObject({ accepted: 2 });
  });
});

describe('FR-015 delayed-dispatch recheck of relationship, purpose and interval', () => {
  it('suppresses the provider effect and releases the reservation when the relationship was revoked after enqueue', async () => {
    const fake = await queued();
    fake.links.find((l) => l.id === LINK_A)!.state = 'revoked';
    const adapter = sandbox({ accepted: true, providerReference: 'ref-1' });
    const result = await worker(fake, adapter).drain();

    expect(result).toMatchObject({ suppressed: 1, accepted: 1 });
    expect(byLink(fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(byLink(fake, LINK_A)?.released_at).toBeInstanceOf(Date);
    expect(adapter.send).toHaveBeenCalledTimes(1);
  });

  it('suppresses when the relationship is disputed, ended, or no longer for the row purpose', async () => {
    const fake = await queued();
    fake.links.find((l) => l.id === LINK_A)!.state = 'disputed';
    fake.links.find((l) => l.id !== LINK_A)!.purpose = 'payer_notices';
    const adapter = sandbox({ accepted: true, providerReference: 'ref-1' });
    const result = await worker(fake, adapter).drain();

    expect(result.suppressed).toBe(2);
    expect(adapter.send).not.toHaveBeenCalled();
  });

  it('suppresses when the effective interval has ended by dispatch time', async () => {
    const fake = await queued();
    fake.links.find((l) => l.id === LINK_A)!.effective_to = new Date(
      Date.now() - 1000,
    );
    const result = await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'ref-1' }),
    ).drain();
    expect(byLink(fake, LINK_A)?.suppression_reason).toBe(
      'RELATIONSHIP_NOT_CURRENT',
    );
    expect(result.suppressed).toBe(1);
  });

  it('suppresses when the learner left the row school', async () => {
    const fake = await queued();
    fake.students.find((s) => s.id === LEARNER_A)!.organization_id =
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
    await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    expect(byLink(fake, LINK_A)?.suppression_reason).toBe(
      'LEARNER_OUT_OF_SCOPE',
    );
  });

  it('suppresses when the guardian record is gone', async () => {
    const fake = await queued();
    fake.guardians.splice(0, fake.guardians.length, fake.guardians[1]);
    await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    expect(byLink(fake, LINK_A)?.suppression_reason).toBe(
      'RECIPIENT_UNAVAILABLE',
    );
  });
});

describe('FR-012 opt-out suppresses a queued send at the provider effect', () => {
  it('suppresses a guardian who turned SMS off after enqueue', async () => {
    const fake = await queued();
    fake.guardians.find((g) => g.id === GUARDIAN_A)!.sms_opt_in = false;
    const adapter = sandbox({ accepted: true, providerReference: 'r' });
    await worker(fake, adapter).drain();

    expect(byLink(fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RECIPIENT_OPTED_OUT',
    });
    expect(adapter.send).toHaveBeenCalledTimes(1);
  });

  it('suppresses a linked guardian whose consent ledger shows an explicit revocation', async () => {
    const fake = await queued();
    fake.consents.push({ user_id: USER_A, revoked_at: new Date() });
    await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    expect(byLink(fake, LINK_A)?.suppression_reason).toBe(
      'RECIPIENT_OPTED_OUT',
    );
  });
});

describe('FR-012 a purpose-and-channel preference suppresses a queued send at the provider effect', () => {
  const pref = (over: Record<string, unknown>) => ({
    tenant_id: TENANT,
    person_ref: GUARDIAN_A,
    purpose: 'guardian_messaging',
    channel: 'sms',
    state: 'opted_out',
    effective_at: new Date(Date.now() - 1000),
    version: 1,
    ...over,
  });

  it('suppresses the opted-out person for that purpose and still delivers to the others', async () => {
    const fake = await queued();
    fake.preferences.push(pref({}));
    const adapter = sandbox({ accepted: true, providerReference: 'r' });
    const result = await worker(fake, adapter).drain();

    expect(result).toMatchObject({ suppressed: 1, accepted: 1 });
    expect(byLink(fake, LINK_A)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'PREFERENCE_OPTED_OUT',
    });
    expect(byLink(fake, LINK_A)?.released_at).toBeInstanceOf(Date);
  });

  it('does not suppress for an opt-out on another purpose or a not-yet-effective opt-out', async () => {
    const fake = await queued();
    fake.preferences.push(pref({ purpose: 'payer_notices' }));
    fake.preferences.push(pref({ version: 1, person_ref: 'p-other' }));
    fake.preferences.push(
      pref({ effective_at: new Date(Date.now() + 3_600_000), version: 2 }),
    );
    const result = await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    expect(result.accepted).toBe(2);
  });

  it('delivers again after an explicit re-subscription, and keeps the earlier opt-out as evidence', async () => {
    const fake = await queued();
    fake.preferences.push(pref({ version: 1 }));
    fake.preferences.push(pref({ version: 2, state: 'opted_in' }));
    const result = await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();

    expect(result.accepted).toBe(2);
    expect(fake.preferences).toHaveLength(2);
  });
});

describe('US-09.1 a block suppresses delivery per recipient only', () => {
  it('suppresses the blocking recipient and still delivers to every other recipient', async () => {
    const fake = await queued();
    fake.blocks.push({
      tenant_id: TENANT,
      state: 'active',
      blocker_id: USER_B,
      blockee_id: ACTOR,
    });
    const adapter = sandbox({ accepted: true, providerReference: 'r' });
    const result = await worker(fake, adapter).drain();

    expect(result).toMatchObject({ suppressed: 1, accepted: 1 });
    expect(adapter.send).toHaveBeenCalledTimes(1);
    expect(adapter.send).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '+255700000001' }),
    );
    const blocked = fake.outbox.find(
      (row) => row.suppression_reason === 'RECIPIENT_BLOCKED',
    );
    expect(blocked).toMatchObject({ state: 'suppressed' });
    expect(
      fake.audit.some((a) =>
        JSON.stringify(a.changes).includes('RECIPIENT_BLOCKED'),
      ),
    ).toBe(true);
  });

  it('suppresses a recipient the sender blocked', async () => {
    const fake = await queued();
    fake.blocks.push({
      tenant_id: TENANT,
      state: 'active',
      blocker_id: ACTOR,
      blockee_id: USER_A,
    });
    await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    expect(byLink(fake, LINK_A)?.suppression_reason).toBe('RECIPIENT_BLOCKED');
  });
});

describe('FR-017 and entitlement are rechecked before the effect', () => {
  it('suppresses and releases when no budget covers dispatch time', async () => {
    const fake = await queued();
    fake.budgets.splice(0, fake.budgets.length);
    const adapter = sandbox({ accepted: true, providerReference: 'r' });
    const result = await worker(fake, adapter).drain();

    expect(result.suppressed).toBe(2);
    expect(byLink(fake, LINK_A)?.suppression_reason).toBe('BUDGET_NOT_CURRENT');
    expect(adapter.send).not.toHaveBeenCalled();
  });

  it('suppresses when the plan entitlement no longer admits the send', async () => {
    const fake = await queued();
    fake.entitlement.allowed = false;
    const adapter = sandbox({ accepted: true, providerReference: 'r' });
    await worker(fake, adapter).drain();

    expect(byLink(fake, LINK_A)?.suppression_reason).toBe('SMS_NOT_ENTITLED');
    expect(adapter.send).not.toHaveBeenCalled();
  });

  it('frees segments for a later batch once rows are suppressed', async () => {
    const fake = await queued({ budget: { period_segment_allowance: 2 } });
    const svc = new CommOutboxService(fake.prisma as never, {
      isGranted: async () => true,
    });
    const next = {
      intent_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01',
      organization_id: SCHOOL,
      purpose: 'guardian_messaging' as const,
      body: 'Meeting at 9 tomorrow',
      learner_refs: [LEARNER_A, LEARNER_B],
    };
    await expect(svc.enqueue(TENANT, ACTOR, next)).rejects.toThrow(
      'SMS_BUDGET_EXCEEDED',
    );
    for (const link of fake.links) link.state = 'revoked';
    await worker(
      fake,
      sandbox({ accepted: true, providerReference: 'r' }),
    ).drain();
    expect(fake.outbox.every((row) => row.state === 'suppressed')).toBe(true);
    fake.links.push(activeLink('l-new-a', LEARNER_A, GUARDIAN_A));
    await expect(
      svc.enqueue(TENANT, ACTOR, { ...next, learner_refs: [LEARNER_A] }),
    ).resolves.toMatchObject({ queued: 1 });
  });
});
