/**
 * FR-012 (BP-BLUEPRINT-0450-PROMPT-001, INV-CONC-008): intent, effect and
 * provider-reference namespaces are distinct; replay identity binds every
 * effect-defining input (amount, currency, payer, invoice/obligation,
 * account) so a changed input is never a replay. SC-003: after a simulated
 * response loss, each operation produces exactly one effect and one identity
 * across 100 repeated retries.
 *
 * Drives the real service through the FixtureProvider and the fake prisma.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from '../common/fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type OperationState,
  type SeparatedOperation,
  IDENTITY_NAMESPACES,
  SEPARATED_OPERATIONS,
  canTransition,
  namespacedId,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type {
  ProviderOperationActor,
  ProviderOperationView,
} from './provider-money-messages-identity.helper';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_PAYER = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';
const RETRIES = 100;

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
  'finance.prompt.send': ['finance'],
  'finance.tokenize.start': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
};

const actor = (userId: string): ProviderOperationActor => ({
  tenantId: T,
  userId,
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
});
const PREPARER = actor('dddddddd-dddd-4ddd-8ddd-dddddddddddd');
const APPROVER = actor('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `fefefefe-fefe-4efe-8efe-${seq.toString(16).padStart(12, 'f')}`;
};

function seedDecision(
  db: ProviderOperationFakePrisma,
  operation: MoneyOperation,
  accountRef = 'acct-1',
  currency = 'KES',
): void {
  db.provider_operation_decisions.rows.push({
    id: `dec-${operation}-${uuid()}`,
    tenant_id: T,
    organization_id: S,
    family: 'MONEY',
    operation,
    provider: 'fixture',
    product_version: 'fixture-1',
    account_ref: accountRef,
    environment: 'SANDBOX',
    country: 'KE',
    currency: operation === 'TOKENIZE' ? null : currency,
    evidence_digest: 'fixture',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2099-01-01T00:00:00Z'),
    revoked_at: null,
  });
}

/**
 * Feature 75 FR-014: a PROMPT reserves against a payable invoice of the same
 * tenant and school in its exact currency, so each PROMPT obligation is a
 * seeded invoice (a non-invoice obligation_ref is denied before effect).
 */
const INV_1 = '1a1a1a1a-1a1a-4a1a-8a1a-1a1a1a1a1a1a';
const INV_2 = '2b2b2b2b-2b2b-4b2b-8b2b-2b2b2b2b2b2b';
function seedPromptInvoice(
  db: ProviderOperationFakePrisma,
  id: string,
): string {
  db.invoices.rows.push({
    id,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal('1000.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
  });
  return id;
}

function setup() {
  const db = createProviderOperationFakePrisma();
  seedPromptInvoice(db, INV_1);
  seedPromptInvoice(db, INV_2);
  for (const op of SEPARATED_OPERATIONS) {
    seedDecision(db, op);
    // A second admitted account and currency, so a changed input would be
    // admissible on its own and only the replay identity can refuse it.
    seedDecision(db, op, 'acct-2', 'UGX');
  }
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${Buffer.from(v).toString('base64')}`,
  } as unknown as EncryptionService;
  const prisma = db as unknown as PrismaService;
  return {
    db,
    fixture,
    service: new ProviderMoneyMessagesIdentityService(
      prisma,
      encryption,
      fixture,
      GRANTS,
      approvingFixtureEntitlements(),
    ),
    reads: new ProviderOperationsReadService(
      prisma,
      encryption,
      fixture,
      GRANTS,
    ),
  };
}

type Dto = Record<string, unknown>;

function dtoFor(operation: SeparatedOperation, intent_id = uuid()): Dto {
  const common = {
    intent_id,
    organization_id: S,
    provider: 'fixture',
    account_ref: 'acct-1',
    environment: 'SANDBOX' as const,
    country: 'KE',
  };
  switch (operation) {
    case 'MANDATE':
      return {
        ...common,
        amount_minor: '120000',
        currency: 'KES',
        payer_id: PAYER,
        obligation_ref: 'plan-1',
      };
    case 'PAYOUT':
      return {
        ...common,
        amount_minor: '50000',
        currency: 'KES',
        recipient_ref: 'rcpt-1',
      };
    case 'PROMPT':
      return {
        ...common,
        amount_minor: '2500',
        currency: 'KES',
        payer_id: PAYER,
        obligation_ref: INV_1,
      };
    default:
      return { ...common, payer_id: PAYER };
  }
}

/** Submit (create; a payout is also approved by a different user). */
async function submit(
  service: ProviderMoneyMessagesIdentityService,
  operation: SeparatedOperation,
  dto: Dto,
): Promise<ProviderOperationView> {
  switch (operation) {
    case 'MANDATE':
      return service.createMandate(PREPARER, dto as never);
    case 'PAYOUT': {
      const requested = await service.createPayout(PREPARER, dto as never);
      return service.approvePayout(APPROVER, requested.id, {
        intent_id: uuid(),
      });
    }
    case 'PROMPT':
      return service.createPrompt(PREPARER, dto as never);
    default:
      return service.startTokenization(PREPARER, dto as never);
  }
}

function effectPath(
  db: ProviderOperationFakePrisma,
  operation: SeparatedOperation,
  effectId: string,
): OperationState[] {
  const rows = db.operation_effect_transitions.rows
    .filter((r) => r.effect_ref === effectId)
    .sort((a, b) => (a.sequence as number) - (b.sequence as number));
  let previous: OperationState | null = null;
  for (const row of rows) {
    const to = row.to_state as OperationState;
    expect(row.from_state ?? null).toBe(previous);
    if (previous !== null)
      expect(canTransition(operation, previous, to)).toBe(true);
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

/** The operation record that carries the effect (mandate/payout/token). */
function recordCount(
  db: ProviderOperationFakePrisma,
  operation: SeparatedOperation,
): number | null {
  if (operation === 'MANDATE') return db.mandates.rows.length;
  if (operation === 'PAYOUT') return db.payouts.rows.length;
  if (operation === 'TOKENIZE') return db.payment_methods_tokens.rows.length;
  return null;
}

/** Effect-defining inputs per operation (FR-012): each change is a new intent. */
const CHANGES: ReadonlyArray<[SeparatedOperation, string, Dto]> = [
  ['MANDATE', 'amount', { amount_minor: '120001' }],
  ['MANDATE', 'currency', { currency: 'UGX' }],
  ['MANDATE', 'payer', { payer_id: OTHER_PAYER }],
  ['MANDATE', 'obligation', { obligation_ref: 'plan-2' }],
  ['MANDATE', 'account', { account_ref: 'acct-2' }],
  ['PAYOUT', 'amount', { amount_minor: '50001' }],
  ['PAYOUT', 'currency', { currency: 'UGX' }],
  ['PAYOUT', 'payee', { recipient_ref: 'rcpt-2' }],
  ['PAYOUT', 'account', { account_ref: 'acct-2' }],
  ['PROMPT', 'amount', { amount_minor: '2501' }],
  ['PROMPT', 'currency', { currency: 'UGX' }],
  ['PROMPT', 'payer', { payer_id: OTHER_PAYER }],
  ['PROMPT', 'invoice', { obligation_ref: INV_2 }],
  ['PROMPT', 'account', { account_ref: 'acct-2' }],
  ['TOKENIZE', 'payer', { payer_id: OTHER_PAYER }],
  ['TOKENIZE', 'account', { account_ref: 'acct-2' }],
];

describe('FR-012 (BP-BLUEPRINT-0450-PROMPT-001) intent, effect and provider-reference namespaces', () => {
  it('FR-012 the three identity namespaces are declared distinct and never collide for the same raw id', () => {
    const prefixes = Object.values(IDENTITY_NAMESPACES);
    expect(new Set(prefixes).size).toBe(prefixes.length);
    const raw = uuid();
    const ids = (['intent', 'effect', 'providerReference'] as const).map((ns) =>
      namespacedId(ns, raw),
    );
    expect(new Set(ids).size).toBe(3);
  });

  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'FR-012 %s: client intent id, intent record, effect and provider reference are four distinct identities',
    async (operation) => {
      const { db, fixture, service } = setup();
      fixture.setScript({ [operation]: 'SUCCEEDED' });
      const dto = dtoFor(operation);
      const view = await submit(service, operation, dto);
      expect(view.state).toBe('SUCCEEDED');
      const ids = [
        view.intent_id,
        view.id,
        view.effect_id,
        view.provider_reference,
      ];
      expect(ids.every((id) => typeof id === 'string' && id.length > 0)).toBe(
        true,
      );
      expect(new Set(ids).size).toBe(4);
      expect(view.intent_id).toBe(dto.intent_id);
      // The provider was keyed by our effect id, never by the client's intent id.
      expect(fixture.calls[0].request.effectId).toBe(view.effect_id);
      expect(
        fixture.calls.some((c) => c.request.effectId === dto.intent_id),
      ).toBe(false);
      expect(db.operation_effects.rows[0]).toMatchObject({
        id: view.effect_id,
        intent_ref: view.id,
      });
    },
  );

  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'FR-012 %s: an effect id or provider reference presented as an intent id is a new intent, never a replay',
    async (operation) => {
      const { db, fixture, service } = setup();
      fixture.setScript({ [operation]: 'SUCCEEDED' });
      const first = await submit(service, operation, dtoFor(operation));
      for (const foreign of [
        first.effect_id,
        first.id,
        first.provider_reference,
      ] as string[]) {
        const dto: Dto = {
          ...dtoFor(operation, foreign),
          payer_id: OTHER_PAYER,
          obligation_ref:
            operation === 'PROMPT'
              ? seedPromptInvoice(db, uuid())
              : `obl-${uuid()}`,
        };
        if (operation === 'PAYOUT') {
          delete dto.payer_id;
          delete dto.obligation_ref;
          dto.recipient_ref = `rcpt-${uuid()}`;
        }
        if (operation === 'TOKENIZE') delete dto.obligation_ref;
        const next = await submit(service, operation, dto);
        expect(next.id).not.toBe(first.id);
        expect(next.effect_id).not.toBe(first.effect_id);
      }
      expect(db.operation_intents.rows).toHaveLength(4);
      expect(new Set(db.operation_effects.rows.map((r) => r.id)).size).toBe(4);
    },
  );
});

describe('FR-012 (BP-BLUEPRINT-0450-PROMPT-001) replay identity binds every effect-defining input', () => {
  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'FR-012 %s: the same intent_id with identical inputs replays the original intent and effect',
    async (operation) => {
      const { db, fixture, service } = setup();
      fixture.setScript({ [operation]: 'SUCCEEDED' });
      const dto = dtoFor(operation);
      const first = await submit(service, operation, dto);
      const again = await submit(service, operation, { ...dto });
      expect(again).toMatchObject({
        id: first.id,
        intent_id: first.intent_id,
        effect_id: first.effect_id,
        provider_reference: first.provider_reference,
        state: first.state,
      });
      expect(fixture.dispatchCount(operation)).toBe(1);
      expect(db.operation_intents.rows).toHaveLength(1);
      expect(db.operation_effects.rows).toHaveLength(1);
    },
  );

  it.each(CHANGES)(
    'FR-012 %s: a changed %s under the same intent_id is 409 PROVIDER.INTENT.CONFLICT before any effect',
    async (operation, _label, change) => {
      const { db, fixture, service } = setup();
      fixture.setScript({ [operation]: 'SUCCEEDED' });
      const dto = dtoFor(operation);
      await submit(service, operation, dto);
      const effectsBefore = db.operation_effects.rows.length;
      const callsBefore = fixture.calls.length;

      const create =
        operation === 'MANDATE'
          ? service.createMandate(PREPARER, { ...dto, ...change } as never)
          : operation === 'PAYOUT'
            ? service.createPayout(PREPARER, { ...dto, ...change } as never)
            : operation === 'PROMPT'
              ? service.createPrompt(PREPARER, { ...dto, ...change } as never)
              : service.startTokenization(PREPARER, {
                  ...dto,
                  ...change,
                } as never);
      const error = await create.then(
        () => null,
        (e: unknown) => e as { code?: string; getStatus?: () => number },
      );
      expect(error?.code).toBe('PROVIDER.INTENT.CONFLICT');
      expect(error?.getStatus?.()).toBe(409);
      expect(db.operation_intents.rows).toHaveLength(1);
      expect(db.operation_effects.rows).toHaveLength(effectsBefore);
      expect(fixture.calls).toHaveLength(callsBefore);
    },
  );

  it('FR-012 the same intent_id reused for a different operation is a conflict, not a replay', async () => {
    const { db, service } = setup();
    const intentId = uuid();
    await service.createMandate(PREPARER, dtoFor('MANDATE', intentId) as never);
    await expect(
      service.createPrompt(PREPARER, dtoFor('PROMPT', intentId) as never),
    ).rejects.toMatchObject({ code: 'PROVIDER.INTENT.CONFLICT' });
    expect(db.operation_intents.rows).toHaveLength(1);
  });

  it('FR-012 the same payer and invoice with a different amount under a new intent_id is a new intent (Edge Cases)', async () => {
    const { db, fixture, service } = setup();
    fixture.setScript({ MANDATE: 'SUCCEEDED' });
    const first = await service.createMandate(
      PREPARER,
      dtoFor('MANDATE') as never,
    );
    const second = await service.createMandate(PREPARER, {
      ...dtoFor('MANDATE'),
      amount_minor: '130000',
    } as never);
    expect(second.id).not.toBe(first.id);
    expect(second.amount_minor).toBe('130000');
    expect(db.operation_intents.rows).toHaveLength(2);
  });
});

describe('SC-003 exactly one effect and one identity across 100 retries after response loss', () => {
  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'SC-003 %s: provider response lost after send, 100 retries, then reconciliation by query',
    async (operation) => {
      const { db, fixture, service, reads } = setup();
      fixture.setScript({ [operation]: 'TIMEOUT_AFTER_SEND' });
      const dto = dtoFor(operation);
      const first = await submit(service, operation, dto);
      expect(first.state).toBe('INDETERMINATE');

      for (let i = 0; i < RETRIES; i += 1) {
        const again = await submit(service, operation, dto);
        expect(again.id).toBe(first.id);
        expect(again.effect_id).toBe(first.effect_id);
        expect(again.state).toBe('INDETERMINATE');
      }
      expect(fixture.dispatchCount(operation)).toBe(1);

      fixture.setQueryOutcome('SUCCEEDED');
      const reconciled = await reads.reconcile(APPROVER, first.id);
      expect(reconciled).toMatchObject({
        id: first.id,
        effect_id: first.effect_id,
        state: 'SUCCEEDED',
      });
      for (let i = 0; i < RETRIES; i += 1) {
        const after = await submit(service, operation, dto);
        expect(after).toMatchObject({
          id: first.id,
          effect_id: first.effect_id,
          state: 'SUCCEEDED',
        });
      }

      expect(fixture.dispatchCount(operation)).toBe(1);
      expect(db.operation_intents.rows).toHaveLength(1);
      expect(db.operation_effects.rows).toHaveLength(1);
      const count = recordCount(db, operation);
      if (count !== null) expect(count).toBe(1);
      expect(effectPath(db, operation, first.effect_id as string)).toEqual([
        'REQUESTED',
        'AWAITING_PROVIDER',
        'INDETERMINATE',
        'SUCCEEDED',
      ]);
    },
  );

  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'SC-003 %s: our response lost after success, 100 retries return the original with no second effect',
    async (operation) => {
      const { db, fixture, service } = setup();
      fixture.setScript({ [operation]: 'SUCCEEDED' });
      const dto = dtoFor(operation);
      const first = await submit(service, operation, dto);
      expect(first.state).toBe('SUCCEEDED');
      for (let i = 0; i < RETRIES; i += 1) {
        const again = await submit(service, operation, dto);
        expect(again).toMatchObject({
          id: first.id,
          effect_id: first.effect_id,
          provider_reference: first.provider_reference,
          state: 'SUCCEEDED',
        });
      }
      expect(fixture.dispatchCount(operation)).toBe(1);
      expect(db.operation_intents.rows).toHaveLength(1);
      expect(db.operation_effects.rows).toHaveLength(1);
      const count = recordCount(db, operation);
      if (count !== null) expect(count).toBe(1);
      expect(effectPath(db, operation, first.effect_id as string)).toEqual([
        'REQUESTED',
        'AWAITING_PROVIDER',
        'SUCCEEDED',
      ]);
    },
  );
});
