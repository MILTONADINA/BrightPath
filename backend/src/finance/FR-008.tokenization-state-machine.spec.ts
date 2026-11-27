/**
 * FR-008 (BP-BLUEPRINT-0450-TOKENIZE-001): a valid tokenization advances only
 * through declared states, preserves identity after response loss and denies
 * before effect when only collection is enabled. With FR-011: only the opaque
 * provider token is stored, encrypted, bound to tenant, school and payer; no
 * PAN or CVV is stored and a token already bound elsewhere is rejected.
 *
 * Drives the real service through the FixtureProvider and the fake prisma.
 */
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
  OPERATION_STATE_MACHINES,
  canTransition,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  FORBIDDEN_CARD_FIELDS,
  hasForbiddenCardField,
} from '../common/provider-card-canary.helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_PAYER = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';

const GRANTS: ProviderOperationGrantTable = {
  'finance.tokenize.start': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
};

const PREPARER: ProviderOperationActor = {
  tenantId: T,
  userId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
};

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `fcfcfcfc-fcfc-4cfc-8cfc-${seq.toString(16).padStart(12, 'f')}`;
};

function seedDecision(
  db: ProviderOperationFakePrisma,
  operation: MoneyOperation,
): void {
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
    // TOKENIZE moves no money: the migration admits a NULL decision currency
    // for it (provider_operation_decisions money-currency check) and the
    // tokenization request carries none. Sibling money rows keep KES.
    currency: operation === 'TOKENIZE' ? null : 'KES',
    evidence_digest: 'fixture',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2099-01-01T00:00:00Z'),
    revoked_at: null,
  });
}

function setup(enabled: MoneyOperation[], fixture = new FixtureProvider()) {
  const db = createProviderOperationFakePrisma();
  for (const op of enabled) seedDecision(db, op);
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

const tokenDto = (intent_id = uuid(), payer_id = PAYER) => ({
  intent_id,
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  payer_id,
});

const DECLARED = Object.keys(
  OPERATION_STATE_MACHINES.TOKENIZE,
) as OperationState[];

function path(
  db: ProviderOperationFakePrisma,
  effectId: string,
): OperationState[] {
  const rows = db.operation_effect_transitions.rows
    .filter((r) => r.effect_ref === effectId)
    .sort((a, b) => (a.sequence as number) - (b.sequence as number));
  let previous: OperationState | null = null;
  for (const row of rows) {
    const to = row.to_state as OperationState;
    expect(DECLARED).toContain(to);
    expect(row.from_state ?? null).toBe(previous);
    if (previous !== null)
      expect(canTransition('TOKENIZE', previous, to)).toBe(true);
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

describe('FR-008 (BP-BLUEPRINT-0450-TOKENIZE-001) tokenization state machine', () => {
  it('advances only through declared states and returns only the hosted entry reference', async () => {
    const { db, fixture, service } = setup(['TOKENIZE']);
    fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const view = await service.startTokenization(PREPARER, tokenDto());
    expect(view.state).toBe('SUCCEEDED');
    expect(view.hosted_entry_ref).toMatch(/^fixture-hosted-/);
    expect(view.amount_minor).toBeNull();
    expect(JSON.stringify(view)).not.toContain('fixture-tok-');
    expect(path(db, view.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'SUCCEEDED',
    ]);
  });

  it('keeps one intent, one effect and one token after response loss', async () => {
    const { db, fixture, service } = setup(['TOKENIZE']);
    fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const dto = tokenDto();
    const first = await service.startTokenization(PREPARER, dto);
    for (let i = 0; i < 25; i += 1) {
      const again = await service.startTokenization(PREPARER, dto);
      expect(again.id).toBe(first.id);
      expect(again.effect_id).toBe(first.effect_id);
    }
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(db.operation_intents.rows).toHaveLength(1);
    expect(db.operation_effects.rows).toHaveLength(1);
    expect(db.payment_methods_tokens.rows).toHaveLength(1);
  });

  it('a post-send timeout stays INDETERMINATE and closes by query with no second dispatch', async () => {
    const { db, fixture, service, reads } = setup(['TOKENIZE']);
    fixture.setScript({ TOKENIZE: 'TIMEOUT_AFTER_SEND' });
    const dto = tokenDto();
    const first = await service.startTokenization(PREPARER, dto);
    expect(first.state).toBe('INDETERMINATE');
    expect((await service.startTokenization(PREPARER, dto)).id).toBe(first.id);
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    fixture.setQueryOutcome('SUCCEEDED');
    const reconciled = await reads.reconcile(PREPARER, first.id);
    expect(reconciled.state).toBe('SUCCEEDED');
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(path(db, first.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
    ]);
  });

  it('with only collection enabled tokenization is denied before any effect', async () => {
    const { db, fixture, service } = setup(['COLLECTION', 'REFUND']);
    await expect(
      service.startTokenization(PREPARER, tokenDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(fixture.calls).toHaveLength(0);
    expect(db.operation_intents.rows).toHaveLength(0);
    expect(db.payment_methods_tokens.rows).toHaveLength(0);
  });

  it('binds the opaque token to tenant, school and payer, encrypted, with no PAN or CVV stored', async () => {
    const { db, fixture, service } = setup(['TOKENIZE']);
    fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const view = await service.startTokenization(PREPARER, tokenDto());
    expect(db.payment_methods_tokens.rows).toHaveLength(1);
    const token = db.payment_methods_tokens.rows[0];
    expect(token).toMatchObject({
      tenant_id: T,
      organization_id: S,
      payer_id: PAYER,
      intent_ref: view.id,
      provider: 'fixture',
      brand_last4_masked: 'Fixture ****4242',
    });
    const plaintext = `fixture-tok-${view.effect_id}`;
    expect(token.provider_token_ciphertext).not.toBe(plaintext);
    expect(String(token.provider_token_ciphertext)).not.toContain(plaintext);
    expect(token.provider_token_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(hasForbiddenCardField(token)).toBe(false);
    for (const field of FORBIDDEN_CARD_FIELDS)
      expect(token).not.toHaveProperty(field);
  });

  it('a provider token already bound to another payer is rejected and not stored again', async () => {
    const fixture = new FixtureProvider({ TOKENIZE: 'SUCCEEDED' });
    jest.spyOn(fixture, 'dispatch').mockImplementation((request) =>
      Promise.resolve({
        outcome: 'SUCCEEDED',
        providerRef: `ref-${request.effectId}`,
        accountRef: request.accountRef,
        currency: null,
        hostedEntryRef: `hosted-${request.effectId}`,
        providerToken: 'reused-opaque-token',
        cardBrand: 'Fixture',
        cardLast4: '4242',
      }),
    );
    const { db, service } = setup(['TOKENIZE'], fixture);
    const first = await service.startTokenization(
      PREPARER,
      tokenDto(uuid(), PAYER),
    );
    expect(first.state).toBe('SUCCEEDED');
    const second = await service.startTokenization(
      PREPARER,
      tokenDto(uuid(), OTHER_PAYER),
    );
    expect(second.state).toBe('FAILED');
    expect(second.hosted_entry_ref ?? null).toBeNull();
    expect(db.payment_methods_tokens.rows).toHaveLength(1);
    expect(db.payment_methods_tokens.rows[0].payer_id).toBe(PAYER);
    expect(
      db.audit_logs.rows.some((r) => r.action === 'operation.quarantined'),
    ).toBe(true);
  });
});
