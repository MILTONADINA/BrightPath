import { RecipientLinkService } from '../recipient-link.service';
import {
  fakeCommIntents,
  nextIntent,
} from '../comm-mutation-intent.spec-helper';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import { CommOutboxService } from './comm-outbox.service';
import { CommOutboxWorkerService } from './comm-outbox-worker.service';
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
  activeLink,
  buildFake,
  type Fake,
  type Row,
} from './comm-outbox-fake.spec-helper';
import { ACCOUNT } from '../provider-callback/comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001 and -AC-001), proved through
 * the real recipient-link service, outbox enqueue and dispatch worker over one
 * in-memory store: a stored address or a guardian link never subscribes a person, and
 * a delayed dispatch rechecks purpose, effective interval and revocation.
 */

const LEARNER_C = 'c1c1c1c1-c1c1-41c1-81c1-c1c1c1c1c1c1';
const GUARDIAN_C = 'c2c2c2c2-c2c2-42c2-82c2-c2c2c2c2c2c2';
const LINK_C = 'c3c3c3c3-c3c3-43c3-83c3-c3c3c3c3c3c3';
const ALL_SCHOOLS = { tenantWide: true, organizationIds: [] as string[] };
const grants = { isGranted: async () => true };

const versioned = (id: string, learner: string, person: string): Row => ({
  ...activeLink(id, learner, person),
  version: 1,
});

/** Three learners, each with a guardian whose stored, opted-in number exists. */
function threeLearnerFake(links: Row[]): Fake {
  const learner = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
  });
  // Each guardian has an account that consented for its learner.
  const account = (id: string) => `user-of-${id}`;
  const guardian = (id: string, phone: string): Row => ({
    id,
    tenant_id: TENANT,
    user_id: account(id),
    phone_primary: phone,
    sms_opt_in: true,
  });
  const fake = buildFake({
    links,
    students: [learner(LEARNER_A), learner(LEARNER_B), learner(LEARNER_C)],
    guardians: [
      guardian(GUARDIAN_A, '+255700000001'),
      guardian(GUARDIAN_B, '+255700000002'),
      guardian(GUARDIAN_C, '+255700000003'),
    ],
  });
  for (const [person, child] of [
    [GUARDIAN_A, LEARNER_A],
    [GUARDIAN_B, LEARNER_B],
    [GUARDIAN_C, LEARNER_C],
  ]) {
    fake.parentalConsents.push({
      tenant_id: TENANT,
      parent_id: account(person),
      student_id: child,
      consent_type: 'communication',
      granted: true,
    });
  }
  const table = fake.prisma.comm_recipient_relationships as Record<
    string,
    unknown
  >;
  // The relationship write the real service issues: compare-and-set on version.
  table.updateMany = jest.fn(
    async (args: { where: Row; data: Row }): Promise<{ count: number }> => {
      const row = fake.links.find(
        (l) =>
          l.id === args.where.id &&
          l.tenant_id === args.where.tenant_id &&
          l.version === args.where.version,
      );
      if (!row) return { count: 0 };
      row.state = args.data.state;
      row.effective_to = args.data.effective_to;
      row.version = (row.version as number) + 1;
      return { count: 1 };
    },
  );
  fake.prisma.comm_mutation_intents = fakeCommIntents();
  return fake;
}

const links = () => [
  versioned(LINK_A, LEARNER_A, GUARDIAN_A),
  versioned(LINK_B, LEARNER_B, GUARDIAN_B),
  versioned(LINK_C, LEARNER_C, GUARDIAN_C),
];

function enqueue(fake: Fake, learners: string[], intent = ENQUEUE_INTENT) {
  return new CommOutboxService(fake.prisma as never, grants).enqueue(
    TENANT,
    ACTOR,
    {
      intent_id: intent,
      organization_id: SCHOOL,
      purpose: 'guardian_messaging',
      body: 'Meeting at 9 tomorrow',
      learner_refs: learners,
    },
  );
}

function change(
  fake: Fake,
  id: string,
  action: 'dispute' | 'narrow' | 'revoke',
  effectiveTo?: string,
) {
  const base = fake.links.find((l) => l.id === id)!.version as number;
  return new RecipientLinkService(fake.prisma as never).change(
    TENANT,
    ACTOR,
    ALL_SCHOOLS,
    id,
    {
      intent_id: nextIntent(),
      base_version: base,
      action,
      ...(effectiveTo ? { effective_to: effectiveTo } : {}),
    },
  );
}

function drain(fake: Fake) {
  const adapter: SmsProviderAdapter & { send: jest.Mock } = {
    provider: 'sandbox',
    send: jest.fn(async () => ({ accepted: true, providerReference: 'p-1' })),
  };
  const worker = new CommOutboxWorkerService(fake.prisma as never, {
    current: () => adapter,
    accountRef: () => ACCOUNT,
  });
  return { adapter, run: () => worker.drain() };
}

const row = (fake: Fake, link: string) =>
  fake.outbox.find((r) => r.recipient_relationship_id === link)!;

describe('feature-09 recipient link row proofs', () => {
  it('BP-COMMS-RECIPIENT-LINK-001 FR-015: a stored address or a guardian link never subscribes a person, and a disputed, narrowed or revoked link stops the delayed dispatch', async () => {
    // A stored, opted-in address without a purpose-specific relationship: no audience.
    const bare = threeLearnerFake([versioned(LINK_A, LEARNER_A, GUARDIAN_A)]);
    await expect(enqueue(bare, [LEARNER_B])).rejects.toMatchObject({
      response: { message: 'COMM_OUTBOX_NO_RECIPIENTS' },
    });
    expect(bare.outbox).toHaveLength(0);

    // The same guardian record under another purpose is not a subscription either.
    const wrongPurpose = threeLearnerFake([
      {
        ...versioned(LINK_A, LEARNER_A, GUARDIAN_A),
        purpose: 'fees_reminders',
      },
    ]);
    await expect(enqueue(wrongPurpose, [LEARNER_A])).rejects.toMatchObject({
      response: { message: 'COMM_OUTBOX_NO_RECIPIENTS' },
    });

    // Three recipients are queued under established links, then each link changes.
    const fake = threeLearnerFake(links());
    await enqueue(fake, [LEARNER_A, LEARNER_B, LEARNER_C]);
    expect(fake.outbox).toHaveLength(3);
    await change(fake, LINK_A, 'dispute');
    await change(fake, LINK_B, 'narrow', '2026-06-01T00:00:00.000Z');
    await change(fake, LINK_C, 'revoke');
    expect(fake.links.map((l) => l.state)).toEqual([
      'disputed',
      'narrowed',
      'revoked',
    ]);

    const { adapter, run } = drain(fake);
    const result = await run();
    expect(result).toMatchObject({ suppressed: 3, accepted: 0 });
    expect(adapter.send).not.toHaveBeenCalled();
    for (const link of [LINK_A, LINK_B, LINK_C]) {
      expect(row(fake, link)).toMatchObject({
        state: 'suppressed',
        suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
      });
    }
    // Every stored number is still on file and opted in: the address alone never sent.
    expect(fake.guardians.every((g) => g.sms_opt_in === true)).toBe(true);
  });

  it('FR-012 a queued send to a guardian with no account is suppressed: nobody can have consented', async () => {
    const fake = threeLearnerFake(links());
    await enqueue(fake, [LEARNER_A]);
    fake.guardians[0].user_id = null;

    const { adapter, run } = drain(fake);

    expect(await run()).toMatchObject({ accepted: 0, suppressed: 1 });
    expect(row(fake, LINK_A).suppression_reason).toBe('RECIPIENT_OPTED_OUT');
    expect(adapter.send).not.toHaveBeenCalled();
  });

  it('BP-COMMS-RECIPIENT-LINK-AC-001 FR-015: a delayed dispatch after a link was narrowed or revoked reaches only the person whose current purpose and interval still hold', async () => {
    const fake = threeLearnerFake(links());
    await enqueue(fake, [LEARNER_A, LEARNER_B, LEARNER_C]);

    // A is narrowed to an end still in the future: its interval still covers dispatch.
    await change(fake, LINK_A, 'narrow', '2999-01-01T00:00:00.000Z');
    // B is narrowed to an end already past: the interval no longer covers dispatch.
    await change(fake, LINK_B, 'narrow', '2026-06-01T00:00:00.000Z');
    // C is revoked outright.
    await change(fake, LINK_C, 'revoke');

    const { adapter, run } = drain(fake);
    const result = await run();

    expect(result).toMatchObject({ claimed: 3, accepted: 1, suppressed: 2 });
    expect(adapter.send).toHaveBeenCalledTimes(1);
    expect(adapter.send).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '+255700000001' }),
    );
    expect(row(fake, LINK_A).state).toBe('accepted');
    expect(row(fake, LINK_B)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    expect(row(fake, LINK_C)).toMatchObject({
      state: 'suppressed',
      suppression_reason: 'RELATIONSHIP_NOT_CURRENT',
    });
    // The suppressed rows released their reservation; the sent one did not.
    expect(row(fake, LINK_B).released_at).toBeInstanceOf(Date);
    expect(row(fake, LINK_C).released_at).toBeInstanceOf(Date);
    expect(row(fake, LINK_A).released_at).toBeNull();

    // A relationship for another purpose does not stand in at the recheck either.
    const purpose = threeLearnerFake(links());
    await enqueue(purpose, [LEARNER_A]);
    purpose.links.find((l) => l.id === LINK_A)!.purpose = 'payer_notices';
    const second = drain(purpose);
    await second.run();
    expect(second.adapter.send).not.toHaveBeenCalled();
    expect(row(purpose, LINK_A).suppression_reason).toBe(
      'RELATIONSHIP_NOT_CURRENT',
    );
  });
});
