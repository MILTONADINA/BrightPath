import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from './encryption.service';
import { Prisma } from '@prisma/client';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from './fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from './fixtures/provider-operation-fake-prisma';
import { containsCardNumberDeep } from './provider-card-canary.helper';
import type { ProviderOperationGrantTable } from './capabilities/provider-money-messages-identity.capabilities';
import type { MoneyOperation } from './graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from '../finance/provider-money-messages-identity.service';
import type { ProviderOperationActor } from '../finance/provider-money-messages-identity.helper';

const T = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
/** FR-014: a payable fee invoice a PROMPT reserves headroom against. */
const INVOICE = '99999999-9999-4999-8999-999999999999';
const PAYER = '33333333-3333-4333-8333-333333333333';
const PAN_CANARY = '4242424242424242';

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
const PREPARER = actor('44444444-4444-4444-8444-444444444444');
const APPROVER = actor('55555555-5555-4555-8555-555555555555');

let seq = 0;
const uuid = () => {
  seq += 1;
  return `99999999-9999-4999-8999-${seq.toString().padStart(12, '0')}`;
};

function seedDecision(
  db: ProviderOperationFakePrisma,
  operation: MoneyOperation,
  over: Record<string, unknown> = {},
) {
  db.provider_operation_decisions.rows.push({
    id: `dec-${operation}-${uuid()}`,
    tenant_id: T,
    organization_id: S,
    family: 'MONEY',
    operation,
    provider: 'fixture',
    product_version: 'fixture-1',
    account_ref: 'acct-1',
    environment: 'SANDBOX',
    country: 'KE',
    currency: operation === 'TOKENIZE' ? null : 'KES',
    evidence_digest: 'fixture',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2099-01-01T00:00:00Z'),
    revoked_at: null,
    ...over,
  });
}

function setup(enabled: MoneyOperation[]) {
  const db = createProviderOperationFakePrisma();
  for (const op of enabled) seedDecision(db, op);
  db.invoices.rows.push({
    id: INVOICE,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal('100.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
  });
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${Buffer.from(v).toString('base64')}`,
  } as unknown as EncryptionService;
  const service = new ProviderMoneyMessagesIdentityService(
    db as unknown as PrismaService,
    encryption,
    fixture,
    GRANTS,
    approvingFixtureEntitlements(),
  );
  return { db, fixture, service };
}

const base = (intent_id = uuid()) => ({
  intent_id,
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
});

const intentCount = (db: ProviderOperationFakePrisma) =>
  db.operation_intents.rows.length;
const effectCount = (db: ProviderOperationFakePrisma) =>
  db.operation_effects.rows.length;

describe('provider money messages identity acceptance', () => {
  it('BP-BLUEPRINT-0450-MANDATE-AC-001 Recurring mandate advances only when admitted and keeps identity', async () => {
    const { db, fixture, service } = setup(['MANDATE']);
    fixture.setScript({ MANDATE: 'SUCCEEDED' });
    const dto = {
      ...base(),
      amount_minor: '250000',
      currency: 'KES',
      payer_id: PAYER,
    };
    const first = await service.createMandate(PREPARER, dto);
    expect(first.state).toBe('SUCCEEDED');
    // Response lost; the client retries with the same intent_id.
    for (let i = 0; i < 100; i += 1) {
      const again = await service.createMandate(PREPARER, dto);
      expect(again.id).toBe(first.id);
      expect(again.effect_id).toBe(first.effect_id);
    }
    expect(fixture.dispatchCount('MANDATE')).toBe(1);
    expect(intentCount(db)).toBe(1);
    expect(effectCount(db)).toBe(1);
    expect(db.mandates.rows).toHaveLength(1);
    expect(db.mandates.rows[0]).toMatchObject({
      amount_minor: 250000n,
      currency: 'KES',
      status: 'SUCCEEDED',
    });
    expect(db.operation_effect_transitions.rows.map((r) => r.to_state)).toEqual(
      ['REQUESTED', 'AWAITING_PROVIDER', 'SUCCEEDED'],
    );

    // Only collection enabled: denied before any effect.
    const collectionOnly = setup(['COLLECTION', 'REFUND']);
    await expect(
      collectionOnly.service.createMandate(PREPARER, {
        ...dto,
        intent_id: uuid(),
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(collectionOnly.fixture.calls).toHaveLength(0);
    expect(intentCount(collectionOnly.db)).toBe(0);

    // Wrong provider, account, scope, stale authority.
    const wrong = setup(['MANDATE']);
    await expect(
      wrong.service.createMandate(PREPARER, {
        ...dto,
        intent_id: uuid(),
        provider: 'other',
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.ACCOUNT.MISMATCH',
    });
    await expect(
      wrong.service.createMandate(PREPARER, {
        ...dto,
        intent_id: uuid(),
        account_ref: 'acct-9',
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.ACCOUNT.MISMATCH',
    });
    await expect(
      wrong.service.createMandate(PREPARER, {
        ...dto,
        intent_id: uuid(),
        organization_id: '66666666-6666-4666-8666-666666666666',
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    wrong.db.provider_operation_decisions.rows[0].valid_to = new Date(
      '2020-01-01T00:00:00Z',
    );
    await expect(
      wrong.service.createMandate(PREPARER, { ...dto, intent_id: uuid() }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.AUTHORITY.STALE',
    });
    expect(wrong.fixture.calls).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0450-PAYOUT-AC-001 Payout advances only when admitted and keeps identity', async () => {
    const { db, fixture, service } = setup(['PAYOUT']);
    fixture.setScript({ PAYOUT: 'SUCCEEDED' });
    const dto = {
      ...base(),
      amount_minor: '50000',
      currency: 'KES',
      recipient_ref: 'rcpt-1',
    };
    const requested = await service.createPayout(PREPARER, dto);
    expect(requested.state).toBe('REQUESTED');
    expect(fixture.calls).toHaveLength(0);
    // Same intent_id: original payout, never a second one (FR-004).
    expect((await service.createPayout(PREPARER, dto)).id).toBe(requested.id);
    // The preparer cannot approve their own payout.
    await expect(
      service.approvePayout(PREPARER, requested.id, { intent_id: uuid() }),
    ).rejects.toThrow();
    const approved = await service.approvePayout(APPROVER, requested.id, {
      intent_id: uuid(),
    });
    expect(approved.state).toBe('SUCCEEDED');
    await service.approvePayout(APPROVER, requested.id, { intent_id: uuid() });
    expect(fixture.dispatchCount('PAYOUT')).toBe(1);
    expect(db.payouts.rows).toHaveLength(1);
    // A changed amount under the same intent_id is a conflict, not a replay.
    await expect(
      service.createPayout(PREPARER, { ...dto, amount_minor: '50001' }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.INTENT.CONFLICT',
    });

    const collectionOnly = setup(['COLLECTION']);
    await expect(
      collectionOnly.service.createPayout(PREPARER, {
        ...dto,
        intent_id: uuid(),
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(collectionOnly.fixture.calls).toHaveLength(0);

    // Stale authority at the delayed effect (approval) denies before dispatch.
    const stale = setup(['PAYOUT']);
    const pending = await stale.service.createPayout(PREPARER, {
      ...dto,
      intent_id: uuid(),
    });
    stale.db.provider_operation_decisions.rows[0].revoked_at = new Date(
      '2026-01-02T00:00:00Z',
    );
    await expect(
      stale.service.approvePayout(APPROVER, pending.id, { intent_id: uuid() }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.AUTHORITY.STALE',
    });
    expect(stale.fixture.calls).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0450-PROMPT-AC-001 Mobile payment prompt advances only when admitted and sends no duplicate', async () => {
    const { db, fixture, service } = setup(['PROMPT']);
    fixture.setScript({ PROMPT: 'TIMEOUT_AFTER_SEND' });
    const dto = {
      ...base(),
      amount_minor: '1000',
      currency: 'KES',
      payer_id: PAYER,
      obligation_ref: INVOICE,
    };
    const first = await service.createPrompt(PREPARER, dto);
    expect(first.state).toBe('INDETERMINATE');
    for (let i = 0; i < 100; i += 1) {
      expect((await service.createPrompt(PREPARER, dto)).id).toBe(first.id);
    }
    // A new intent for the same obligation is refused while one is pending.
    await expect(
      service.createPrompt(PREPARER, { ...dto, intent_id: uuid() }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.PROMPT.PENDING',
    });
    expect(fixture.dispatchCount('PROMPT')).toBe(1);
    expect(intentCount(db)).toBe(1);

    const collectionOnly = setup(['COLLECTION', 'REFUND']);
    await expect(
      collectionOnly.service.createPrompt(PREPARER, {
        ...dto,
        intent_id: uuid(),
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(collectionOnly.fixture.calls).toHaveLength(0);

    const wrong = setup(['PROMPT']);
    await expect(
      wrong.service.createPrompt(PREPARER, {
        ...dto,
        intent_id: uuid(),
        currency: 'UGX',
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    await expect(
      wrong.service.createPrompt(PREPARER, {
        ...dto,
        intent_id: uuid(),
        provider: 'other',
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.ACCOUNT.MISMATCH',
    });
    expect(wrong.fixture.calls).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0450-TOKENIZE-AC-001 Card tokenization advances only when admitted and stores no card data', async () => {
    const { db, fixture, service } = setup(['TOKENIZE']);
    fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const dto = { ...base(), payer_id: PAYER };
    const first = await service.startTokenization(PREPARER, dto);
    expect(first.state).toBe('SUCCEEDED');
    expect(first.hosted_entry_ref).toMatch(/^fixture-hosted-/);
    const again = await service.startTokenization(PREPARER, dto);
    expect(again.id).toBe(first.id);
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(db.payment_methods_tokens.rows).toHaveLength(1);
    const token = db.payment_methods_tokens.rows[0];
    expect(token).toMatchObject({
      tenant_id: T,
      organization_id: S,
      payer_id: PAYER,
    });
    expect(String(token.provider_token_ciphertext)).not.toContain(
      'fixture-tok-',
    );
    expect(JSON.stringify(first)).not.toContain('fixture-tok-');

    // Seeded card-number canary: a provider result carrying a PAN is quarantined.
    const canary = setup(['TOKENIZE']);
    const leaky = new FixtureProvider({ TOKENIZE: 'SUCCEEDED' });
    jest.spyOn(leaky, 'dispatch').mockResolvedValue({
      outcome: 'SUCCEEDED',
      providerRef: 'ref-1',
      accountRef: 'acct-1',
      currency: null,
      providerToken: PAN_CANARY,
      cardBrand: 'Visa',
      cardLast4: PAN_CANARY,
    });
    const canaryService = new ProviderMoneyMessagesIdentityService(
      canary.db as unknown as PrismaService,
      { encrypt: (v: string) => v } as unknown as EncryptionService,
      leaky,
      GRANTS,
      approvingFixtureEntitlements(),
    );
    const quarantined = await canaryService.startTokenization(PREPARER, {
      ...base(),
      payer_id: PAYER,
    });
    expect(quarantined.state).toBe('FAILED');
    expect(containsCardNumberDeep(canary.db.allRows())).toBe(false);
    expect(containsCardNumberDeep(quarantined)).toBe(false);

    const collectionOnly = setup(['COLLECTION']);
    await expect(
      collectionOnly.service.startTokenization(PREPARER, {
        ...dto,
        intent_id: uuid(),
      }),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(collectionOnly.fixture.calls).toHaveLength(0);
  });
});
