/**
 * US-75.4 Card tokenization is its own operation (BP-BLUEPRINT-0450-TOKENIZE-AC-001).
 *
 * Independent test: a tokenization fixture progresses through declared states
 * with a stable identity; collection-only configuration denies before effect;
 * a seeded card-number canary appears in no log, store or client artifact
 * (FR-011, SC-004). The canary is seeded on every path a provider or client
 * could push it in: the provider token, the masked hint, the provider and
 * hosted references (dispatch and reconcile-by-query), and a client body.
 *
 * The identity encryption double stores values verbatim, so a canary that
 * reached a row would be visible to the scan rather than hidden by ciphertext.
 */
import { Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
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
import type { MoneyOperation } from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  containsCardNumber,
  containsCardNumberDeep,
} from '../common/provider-card-canary.helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type { ProviderDispatchResult } from './provider-operation-adapter';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';
import { ProviderTokenizationSessionDto } from './dto/provider-money-messages-identity.dto';

/** Luhn-valid test card number; must never be persisted, logged or returned. */
const PAN_CANARY = '4111111111111111';
const CVV_CANARY = '737';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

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
  return `f0f0f0f0-f0f0-40f0-80f0-${seq.toString(16).padStart(12, 'f')}`;
};

const LEAKY_RESULT: ProviderDispatchResult = {
  outcome: 'SUCCEEDED',
  providerRef: `ref-${PAN_CANARY}`,
  accountRef: 'acct-1',
  currency: null,
  hostedEntryRef: `hosted-${PAN_CANARY}`,
  providerToken: PAN_CANARY,
  cardBrand: 'Visa',
  cardLast4: PAN_CANARY,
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
    encrypt: (v: string) => v,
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

const tokenDto = (intent_id = uuid()) => ({
  intent_id,
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  payer_id: PAYER,
});

const serialize = (value: unknown): string =>
  JSON.stringify(value, (_k, v: unknown) =>
    typeof v === 'bigint' ? v.toString() : v,
  );

/** Every argument passed to console or the Nest Logger during a test. */
let logged: unknown[][] = [];
const LOG_METHODS = [
  'log',
  'error',
  'warn',
  'debug',
  'verbose',
  'fatal',
] as const;

beforeEach(() => {
  logged = [];
  const capture = (...args: unknown[]) => {
    logged.push(args);
  };
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(console, m).mockImplementation(capture);
  }
  type LogFns = Record<string, (...args: unknown[]) => unknown>;
  for (const target of [
    Logger.prototype as unknown as LogFns,
    Logger as unknown as LogFns,
  ]) {
    for (const m of LOG_METHODS) {
      if (typeof target[m] === 'function')
        jest.spyOn(target, m).mockImplementation(capture);
    }
  }
});

afterEach(() => {
  jest.restoreAllMocks();
});

function expectCanaryAbsent(
  db: ProviderOperationFakePrisma,
  ...responses: unknown[]
): void {
  const rows = db.allRows();
  expect(serialize(rows)).not.toContain(PAN_CANARY);
  expect(containsCardNumberDeep(rows)).toBe(false);
  for (const response of responses) {
    expect(serialize(response)).not.toContain(PAN_CANARY);
    expect(containsCardNumberDeep(response)).toBe(false);
  }
  expect(serialize(logged)).not.toContain(PAN_CANARY);
  expect(containsCardNumberDeep(logged)).toBe(false);
}

describe('US-75.4 card tokenization is its own operation', () => {
  it('the canary detector itself recognises the seeded card number', () => {
    expect(containsCardNumber(PAN_CANARY)).toBe(true);
    expect(containsCardNumber(`ref-${PAN_CANARY}`)).toBe(true);
  });

  it('progresses through declared states with a stable identity and no card data anywhere', async () => {
    const { db, fixture, service } = setup(['TOKENIZE']);
    fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const dto = tokenDto();
    const first = await service.startTokenization(PREPARER, dto);
    const again = await service.startTokenization(PREPARER, dto);
    expect(first.state).toBe('SUCCEEDED');
    expect(again).toMatchObject({ id: first.id, effect_id: first.effect_id });
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(db.operation_effect_transitions.rows.map((r) => r.to_state)).toEqual(
      ['REQUESTED', 'AWAITING_PROVIDER', 'SUCCEEDED'],
    );
    expect(db.payment_methods_tokens.rows[0]).toMatchObject({
      tenant_id: T,
      payer_id: PAYER,
    });
    expectCanaryAbsent(db, first, again);
  });

  it('with only collection enabled it denies before effect', async () => {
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

  it('a provider dispatch result carrying the canary is quarantined and the canary is stored nowhere', async () => {
    const fixture = new FixtureProvider({ TOKENIZE: 'SUCCEEDED' });
    jest.spyOn(fixture, 'dispatch').mockResolvedValue(LEAKY_RESULT);
    const { db, service } = setup(['TOKENIZE'], fixture);
    const view = await service.startTokenization(PREPARER, tokenDto());
    expect(view.state).toBe('FAILED');
    expect(view.provider_reference).toBeNull();
    expect(view.hosted_entry_ref ?? null).toBeNull();
    expect(db.payment_methods_tokens.rows).toHaveLength(0);
    expect(
      db.audit_logs.rows.some((r) => r.action === 'operation.quarantined'),
    ).toBe(true);
    expectCanaryAbsent(db, view);
  });

  it('a reconcile-by-query result carrying the canary is quarantined the same way', async () => {
    const fixture = new FixtureProvider({ TOKENIZE: 'TIMEOUT_AFTER_SEND' });
    const { db, service, reads } = setup(['TOKENIZE'], fixture);
    const pending = await service.startTokenization(PREPARER, tokenDto());
    expect(pending.state).toBe('INDETERMINATE');
    jest.spyOn(fixture, 'query').mockResolvedValue(LEAKY_RESULT);
    const reconciled = await reads.reconcile(PREPARER, pending.id);
    const read = await reads.get(PREPARER, pending.id);
    expect(read.state).toBe('FAILED');
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(db.payment_methods_tokens.rows).toHaveLength(0);
    expectCanaryAbsent(db, pending, reconciled, read);
  });

  it('a client body carrying a card number or CVV is rejected by the DTO whitelist', async () => {
    const body = { ...tokenDto(), card_number: PAN_CANARY, cvv: CVV_CANARY };
    const instance = plainToInstance(ProviderTokenizationSessionDto, body);
    const errors = await validate(instance, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const rejected = errors.map((e) => e.property).sort();
    expect(rejected).toEqual(['card_number', 'cvv']);
    // The DTO declares no card field at all, so nothing can carry one inward.
    const clean = plainToInstance(ProviderTokenizationSessionDto, tokenDto());
    expect(
      await validate(clean, { whitelist: true, forbidNonWhitelisted: true }),
    ).toEqual([]);
  });
});
