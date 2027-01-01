import { BadRequestException, ConflictException } from '@nestjs/common';
import { UserBlockService } from './user-block.service';
import { RecipientLinkService } from './recipient-link.service';
import { CommunicationLocaleService } from './communication-locale.service';
import { runCommIntent, commIntentDigest } from './comm-mutation-intent.helper';
import { fakeCommIntents } from './comm-mutation-intent.spec-helper';

// The grant re-read and the guardian-link rule are proved through the route in
// recipient-link-stored-grant.FR-015.http.spec.ts; this file is about the rest.
jest.mock('./recipient-link-grant.helper', () => ({
  assertDispatchGrantNow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./recipient-link-guardian.helper', () => ({
  GUARDIAN_LIMIT: 100,
  linkableGuardians: jest.fn((_db, _tenant, _learner) =>
    Promise.resolve({ has: () => true }),
  ),
}));

/**
 * GBFIX-F5/F6 (OWNER-DECISIONS 2026-11-18): lift user block, recipient-link change and
 * locale-template create replay their first result for a repeated intent_id with the
 * same request, refuse a different request with 409, and claim the intent in the same
 * transaction as the effect (a failed effect leaves no claim).
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '33333333-3333-4333-8333-333333333333';
const ROW_ID = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

/** Prisma double whose $transaction rolls back intent claims on failure. */
function txPrisma(models: Record<string, unknown>) {
  const intents = fakeCommIntents();
  const tx = {
    ...models,
    comm_mutation_intents: intents,
    $executeRaw: jest.fn(async () => 1),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (fn: (client: unknown) => unknown) => {
      const claimed = intents.rows.length;
      try {
        return await fn(tx);
      } catch (err) {
        intents.rows.splice(claimed);
        throw err;
      }
    }),
  };
  return { prisma, intents };
}

function blockHarness() {
  const row = {
    id: ROW_ID,
    tenant_id: TENANT,
    blocker_id: ALICE,
    blockee_id: BOB,
    state: 'active',
    version: 1,
    updated_at: new Date(),
  };
  const comm = {
    findFirst: jest.fn(async () => ({ ...row })),
    updateMany: jest.fn(
      async (args: { where: { version: number; state: string } }) => {
        if (
          row.state !== args.where.state ||
          row.version !== args.where.version
        )
          return { count: 0 };
        row.state = 'lifted';
        row.version += 1;
        return { count: 1 };
      },
    ),
  };
  const { prisma, intents } = txPrisma({
    comm_user_blocks: comm,
    audit_logs: { create: jest.fn() },
  });
  const grants = { isGranted: jest.fn(async () => true) };
  return {
    service: new UserBlockService(prisma as never, grants as never),
    comm,
    intents,
  };
}

describe('GBFIX-F5 lift user block is replayed by intent_id', () => {
  it('GBFIX-F5-lift-replay: the same intent and body replays the first lift without a second effect', async () => {
    const { service, comm, intents } = blockHarness();
    const first = await service.lift(TENANT, ALICE, ROW_ID, {
      intent_id: INTENT,
      base_version: 1,
    });
    const again = await service.lift(TENANT, ALICE, ROW_ID, {
      intent_id: INTENT,
      base_version: 1,
    });
    expect(first).toMatchObject({ state: 'lifted', version: 2 });
    expect(again).toEqual(first);
    expect(comm.updateMany).toHaveBeenCalledTimes(1);
    expect(intents.rows).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        intent_id: INTENT,
        operation_id: 'communication.user_block.lift',
        actor_id: ALICE,
        scope_ref: `user_block:${ROW_ID}`,
        result_ref: ROW_ID,
        request_digest: commIntentDigest('communication.user_block.lift', {
          id: ROW_ID,
          base_version: 1,
        }),
      }),
    ]);
  });

  it('GBFIX-F5-lift-digest: the same intent with a different body is 409', async () => {
    const { service } = blockHarness();
    await service.lift(TENANT, ALICE, ROW_ID, {
      intent_id: INTENT,
      base_version: 1,
    });
    await expect(
      service.lift(TENANT, ALICE, ROW_ID, {
        intent_id: INTENT,
        base_version: 2,
      }),
    ).rejects.toThrow(new ConflictException('COMM_INTENT_REUSED'));
  });

  it('GBFIX-F5-lift-failed-effect: a refused lift leaves no claim, so the intent is still free', async () => {
    const { service, intents } = blockHarness();
    await expect(
      service.lift(TENANT, ALICE, ROW_ID, {
        intent_id: INTENT,
        base_version: 7,
      }),
    ).rejects.toThrow('USER_BLOCK_VERSION_CONFLICT');
    expect(intents.rows).toHaveLength(0);
  });

  it('GBFIX-F5-lift-intent-required: a lift without intent_id is refused before any effect', async () => {
    const { service, comm } = blockHarness();
    await expect(
      service.lift(TENANT, ALICE, ROW_ID, { base_version: 1 } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(comm.updateMany).not.toHaveBeenCalled();
  });
});

describe('GBFIX-F6 recipient-link change and locale-template create are replayed by intent_id', () => {
  function linkHarness() {
    const row = {
      id: ROW_ID,
      tenant_id: TENANT,
      learner_ref: BOB,
      person_ref: ALICE,
      purpose: 'academic',
      state: 'active',
      version: 1,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null as Date | null,
    };
    const comm = {
      findFirst: jest.fn(async () => ({ ...row })),
      updateMany: jest.fn(
        async (args: {
          where: { version: number };
          data: { state: string };
        }) => {
          if (row.version !== args.where.version) return { count: 0 };
          row.state = args.data.state;
          row.version += 1;
          return { count: 1 };
        },
      ),
    };
    const { prisma, intents } = txPrisma({
      comm_recipient_relationships: comm,
      audit_logs: { create: jest.fn() },
      students: { findFirst: jest.fn(async () => ({ id: BOB })) },
    });
    return {
      service: new RecipientLinkService(prisma as never),
      comm,
      intents,
    };
  }
  const ALL = { tenantWide: true, organizationIds: [] } as never;

  it('GBFIX-F6-link-replay: the same intent and body replays the first change; another body or actor is 409', async () => {
    const { service, comm, intents } = linkHarness();
    const dto = {
      intent_id: INTENT,
      action: 'dispute',
      base_version: 1,
    } as never;
    const first = await service.change(TENANT, ALICE, ALL, ROW_ID, dto);
    const again = await service.change(TENANT, ALICE, ALL, ROW_ID, dto);
    expect(first).toMatchObject({ state: 'disputed', version: 2 });
    expect(again).toEqual(first);
    expect(comm.updateMany).toHaveBeenCalledTimes(1);
    expect(intents.rows[0]).toMatchObject({
      operation_id: 'communication.recipient_link.change',
      result_ref: ROW_ID,
    });
    await expect(
      service.change(TENANT, ALICE, ALL, ROW_ID, {
        intent_id: INTENT,
        action: 'revoke',
        base_version: 1,
      } as never),
    ).rejects.toThrow('COMM_INTENT_REUSED');
    await expect(service.change(TENANT, BOB, ALL, ROW_ID, dto)).rejects.toThrow(
      'COMM_INTENT_REUSED',
    );
  });

  function localeHarness() {
    const templates: Array<Record<string, unknown>> = [];
    const { prisma, intents } = txPrisma({
      communication_locale_templates: {
        create: jest.fn(async (args: { data: Record<string, unknown> }) => {
          if (
            templates.some(
              (t) =>
                t.language_code === args.data.language_code &&
                t.template_key === args.data.template_key,
            )
          ) {
            throw Object.assign(new Error('unique'), { code: 'P2002' });
          }
          templates.push(args.data);
          return args.data;
        }),
        findFirst: jest.fn(
          async (args: { where: { id: string; tenant_id: string } }) =>
            templates.find(
              (t) =>
                t.id === args.where.id && t.tenant_id === args.where.tenant_id,
            ) ?? null,
        ),
      },
    });
    const service = new CommunicationLocaleService(
      prisma as never,
      { logAwait: jest.fn() } as never,
    );
    return { service, templates, intents };
  }

  it('GBFIX-F6-locale-replay: the same intent and body replays the first template; another body is 409', async () => {
    const { service, templates, intents } = localeHarness();
    const dto = {
      intent_id: INTENT,
      language_code: 'ar',
      template_key: 'otp_verification',
      body_text: 'نص',
    } as never;
    const first = await service.recordReviewedTemplate(TENANT, ALICE, dto);
    const again = await service.recordReviewedTemplate(TENANT, ALICE, dto);
    expect(again).toEqual(first);
    expect(templates).toHaveLength(1);
    expect(intents.rows[0]).toMatchObject({
      operation_id: 'communication.locale_template.create',
      result_ref: first.id,
    });
    await expect(
      service.recordReviewedTemplate(TENANT, ALICE, {
        ...(dto as object),
        body_text: 'آخر',
      } as never),
    ).rejects.toThrow('COMM_INTENT_REUSED');
  });

  it('GBFIX-F6-race: a concurrent claim that committed first is replayed, not duplicated', async () => {
    const intents = fakeCommIntents();
    let calls = 0;
    const prisma = {
      $executeRaw: jest.fn(async () => 1),
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => {
        calls += 1;
        if (calls === 1) {
          // Another request commits the same intent between our lookup and insert.
          intents.rows.push({
            tenant_id: TENANT,
            intent_id: INTENT,
            operation_id: 'communication.user_block.lift',
            actor_id: ALICE,
            scope_ref: 'user_block:x',
            request_digest: 'd'.repeat(64),
            result_ref: ROW_ID,
          });
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        return fn({ comm_mutation_intents: intents });
      }),
    };
    const mutate = jest.fn();
    const result = await runCommIntent(
      prisma as never,
      {
        tenantId: TENANT,
        intentId: INTENT,
        operationId: 'communication.user_block.lift',
        actorId: ALICE,
        scopeRef: 'user_block:x',
        requestDigest: 'd'.repeat(64),
      },
      ROW_ID,
      { replay: async (_tx, ref) => ({ replayed: ref }), mutate },
    );
    expect(result).toEqual({ replayed: ROW_ID });
    expect(mutate).not.toHaveBeenCalled();
  });
});
