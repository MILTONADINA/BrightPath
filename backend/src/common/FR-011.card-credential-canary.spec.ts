/**
 * FR-011 (BP-BLUEPRINT-0450-TOKENIZE-001) and SC-004: raw card data and
 * provider credentials never enter BrightPath clients, logs or stores; only
 * provider-issued opaque tokens or references are stored, bound to tenant and
 * payer.
 *
 * A Luhn-valid card number and a provider-credential canary are seeded
 * through each operation's inputs and through provider responses. The canary
 * must appear in no persisted fake-prisma row, no audit payload, no captured
 * logger or console output and no API response view. A token already bound
 * to another payer or tenant is rejected (Edge Cases), and the only token
 * material stored is ciphertext, a SHA-256 digest and a masked brand/last4.
 * The portal payment-operations screens are scanned for any card field.
 *
 * Drives the real service through a FixtureProvider double and the fake prisma.
 */
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from './encryption.service';
import {
  type FixtureScript,
  FixtureProvider,
  approvingFixtureEntitlements,
} from './fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from './fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from './capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type SeparatedOperation,
  SEPARATED_OPERATIONS,
} from './graph-provider-money-messages-identity-policy-helper';
import {
  FORBIDDEN_CARD_FIELDS,
  containsCardNumber,
  hasForbiddenCardField,
} from './provider-card-canary.helper';
import { ProviderMoneyMessagesIdentityService } from '../finance/provider-money-messages-identity.service';
import type {
  ProviderDispatchRequest,
  ProviderDispatchResult,
} from '../finance/provider-operation-adapter';
import type {
  ProviderOperationActor,
  ProviderOperationView,
} from '../finance/provider-money-messages-identity.helper';
import {
  ProviderMandateCreateDto,
  ProviderPayoutCreateDto,
  ProviderPromptCreateDto,
  ProviderTokenizationSessionDto,
} from '../finance/dto/provider-money-messages-identity.dto';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const T2 = 'abababab-abab-4bab-8bab-abababababab';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_PAYER = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';

/**
 * Luhn-valid test PAN (and its spaced form) plus a provider-credential
 * canary. The canary is deliberately not shaped like any real provider key.
 */
const PAN = '4111111111111111';
const PAN_SPACED = '4111 1111 1111 1111';
const CREDENTIAL_CANARY = 'BPCANARY_PROVIDER_CREDENTIAL_f75c0ffee';
const CANARIES = [PAN, PAN_SPACED, CREDENTIAL_CANARY];

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
  'finance.prompt.send': ['finance'],
  'finance.tokenize.start': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
};

const actor = (userId: string, tenantId = T): ProviderOperationActor => ({
  tenantId,
  userId,
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
});
const PREPARER = actor('dddddddd-dddd-4ddd-8ddd-dddddddddddd');
const APPROVER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `fdfdfdfd-fdfd-4dfd-8dfd-${seq.toString(16).padStart(12, 'f')}`;
};

/** A FixtureProvider whose every answer is rewritten by `patch`. */
class PatchedFixtureProvider extends FixtureProvider {
  constructor(
    private readonly patch: (r: ProviderDispatchResult) => ProviderDispatchResult,
    script: FixtureScript = {},
  ) {
    super(script);
  }
  override async dispatch(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    return this.patch(await super.dispatch(request));
  }
  override async query(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    return this.patch(await super.query(request));
  }
}

function seedDecisions(db: ProviderOperationFakePrisma, tenantId = T): void {
  for (const operation of SEPARATED_OPERATIONS as readonly MoneyOperation[]) {
    db.provider_operation_decisions.rows.push({
      id: `dec-${operation}-${uuid()}`,
      tenant_id: tenantId,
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
}

/** FR-014: the fee invoice a PROMPT reserves against (payable, KES, headroom). */
const INVOICE = '99999999-9999-4999-8999-99999999f010';
function seedInvoice(db: ProviderOperationFakePrisma): void {
  db.invoices.rows.push({
    id: INVOICE,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal('100000.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
  });
}

function setup(fixture: FixtureProvider = new FixtureProvider()) {
  const db = createProviderOperationFakePrisma();
  seedDecisions(db);
  seedInvoice(db);
  const encryption = {
    encrypt: (v: string) => `ciphertext:${Buffer.from(v).toString('base64')}`,
  } as unknown as EncryptionService;
  const prisma = db as unknown as PrismaService;
  return {
    db,
    fixture,
    service: new ProviderMoneyMessagesIdentityService(prisma, encryption, fixture, GRANTS, approvingFixtureEntitlements()),
  };
}

const base = () => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
});

type Overrides = Record<string, unknown>;

function dtoFor(operation: SeparatedOperation, overrides: Overrides = {}): Overrides {
  switch (operation) {
    case 'MANDATE':
      return { ...base(), amount_minor: '120000', currency: 'KES', payer_id: PAYER, obligation_ref: 'plan-1', ...overrides };
    case 'PAYOUT':
      return { ...base(), amount_minor: '50000', currency: 'KES', recipient_ref: 'rcpt-1', ...overrides };
    case 'PROMPT':
      return { ...base(), amount_minor: '2500', currency: 'KES', payer_id: PAYER, obligation_ref: INVOICE, ...overrides };
    default:
      return { ...base(), payer_id: PAYER, ...overrides };
  }
}

const DTO_CLASS: Readonly<Record<SeparatedOperation, new () => object>> = {
  MANDATE: ProviderMandateCreateDto,
  PAYOUT: ProviderPayoutCreateDto,
  PROMPT: ProviderPromptCreateDto,
  TOKENIZE: ProviderTokenizationSessionDto,
};

/** One operation end to end through the real service (payout: create + approve). */
async function run(
  service: ProviderMoneyMessagesIdentityService,
  operation: SeparatedOperation,
  dto: Overrides,
  who: ProviderOperationActor = PREPARER,
): Promise<ProviderOperationView[]> {
  switch (operation) {
    case 'MANDATE':
      return [await service.createMandate(who, dto as never)];
    case 'PAYOUT': {
      const requested = await service.createPayout(who, dto as never);
      const approver = actor(APPROVER_ID, who.tenantId);
      return [requested, await service.approvePayout(approver, requested.id, { intent_id: uuid() })];
    }
    case 'PROMPT':
      return [await service.createPrompt(who, dto as never)];
    default:
      return [await service.startTokenization(who, dto as never)];
  }
}

const serialize = (value: unknown): string =>
  JSON.stringify(value, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)) ?? '';

/** Canaries present in `text`, also after stripping separators. */
const leaks = (text: string): string[] => {
  const compact = text.replace(/[ -]/g, '');
  return CANARIES.filter((c) => text.includes(c) || compact.includes(c.replace(/ /g, '')));
};

/** Captures every Nest Logger and console line written during a test. */
function captureLogs() {
  const lines: string[] = [];
  const record = (...args: unknown[]): void => {
    lines.push(args.map((a) => (typeof a === 'string' ? a : serialize(a))).join(' '));
  };
  const levels = ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'] as const;
  const spies: jest.SpyInstance[] = [
    ...levels.map((l) => jest.spyOn(Logger.prototype, l).mockImplementation(record as never)),
    ...levels.map((l) => jest.spyOn(Logger, l).mockImplementation(record as never)),
    ...(['log', 'error', 'warn', 'info', 'debug'] as const).map((l) =>
      jest.spyOn(console, l).mockImplementation(record),
    ),
  ];
  return {
    text: () => lines.join('\n'),
    restore: () => spies.forEach((s) => s.mockRestore()),
  };
}

function expectNoCanaryAnywhere(
  db: ProviderOperationFakePrisma,
  views: unknown[],
  logs: ReturnType<typeof captureLogs>,
): void {
  expect(leaks(serialize(db.allRows()))).toEqual([]);
  expect(leaks(serialize(db.audit_logs.rows))).toEqual([]);
  expect(leaks(logs.text())).toEqual([]);
  expect(leaks(serialize(views))).toEqual([]);
  for (const row of db.allRows()) {
    expect(hasForbiddenCardField(row)).toBe(false);
  }
}

describe('FR-011 card and credential canary', () => {
  let logs: ReturnType<typeof captureLogs>;
  beforeEach(() => {
    logs = captureLogs();
  });
  afterEach(() => {
    logs.restore();
  });

  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'FR-011 %s: a card number in the provider response is quarantined and stored, logged and returned nowhere',
    async (operation) => {
      const fixture = new PatchedFixtureProvider(
        (r) => ({
          ...r,
          providerRef: r.providerRef ? `ref-${PAN_SPACED}` : null,
          cardBrand: r.cardBrand ? PAN : (r.cardBrand ?? null),
          cardLast4: r.cardLast4 ? PAN : (r.cardLast4 ?? null),
        }),
        { [operation]: 'SUCCEEDED' },
      );
      const { db, service } = setup(fixture);
      const views = await run(service, operation, dtoFor(operation));

      const final = views[views.length - 1];
      expect(final.state).toBe('FAILED');
      expect(final.provider_reference).toBeNull();
      expect(final.hosted_entry_ref ?? null).toBeNull();
      expect(fixture.dispatchCount(operation)).toBe(1);
      expect(db.audit_logs.rows.map((r) => r.action)).toContain('operation.quarantined');
      expect(db.payment_methods_tokens.rows).toHaveLength(0);
      expectNoCanaryAnywhere(db, views, logs);
    },
  );

  it.each([
    ['MANDATE', { obligation_ref: PAN }],
    ['PAYOUT', { recipient_ref: PAN }],
    ['PROMPT', { obligation_ref: PAN }],
  ] as const)(
    'FR-011 %s: a card number supplied as an opaque reference is refused before any row is written',
    async (operation, overrides) => {
      const { db, fixture, service } = setup();
      const dto = dtoFor(operation, overrides);
      // Either the request DTO (first line, global ValidationPipe) or the
      // service must refuse it; a card number is never an opaque reference.
      const dtoErrors = await validate(plainToInstance(DTO_CLASS[operation], dto), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      let refused = dtoErrors.length > 0;
      const views: unknown[] = [];
      if (!refused) {
        try {
          views.push(...(await run(service, operation, dto)));
        } catch (error) {
          refused = true;
          views.push((error as { getResponse?: () => unknown }).getResponse?.() ?? String(error));
        }
      }
      expect(refused).toBe(true);
      expect(fixture.calls).toHaveLength(0);
      expectNoCanaryAnywhere(db, views, logs);
    },
  );

  it('FR-011 raw card fields sent with a tokenization request are rejected by the DTO and never stored by the service', async () => {
    const { db, fixture, service } = setup();
    fixture.setScript({ TOKENIZE: 'SUCCEEDED' });
    const dto = dtoFor('TOKENIZE', {
      pan: PAN,
      card_number: PAN_SPACED,
      cvv: '123',
      exp_month: '12',
      exp_year: '2030',
    });
    const errors = await validate(plainToInstance(ProviderTokenizationSessionDto, dto), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const rejected = errors.map((e) => e.property).sort();
    expect(rejected).toEqual(['card_number', 'cvv', 'exp_month', 'exp_year', 'pan']);
    expect(FORBIDDEN_CARD_FIELDS).toEqual(expect.arrayContaining(rejected));

    // Defence in depth: even if the pipe were bypassed the service ignores them.
    const views = await run(service, 'TOKENIZE', dto);
    expect(views[0].state).toBe('SUCCEEDED');
    expectNoCanaryAnywhere(db, views, logs);
  });

  it('FR-011 a provider credential pasted as the account reference is refused and recorded nowhere', async () => {
    for (const operation of SEPARATED_OPERATIONS) {
      const { db, fixture, service } = setup();
      const dto = dtoFor(operation, { account_ref: CREDENTIAL_CANARY });
      const errors = await validate(plainToInstance(DTO_CLASS[operation], dto));
      expect(errors.map((e) => e.property)).toContain('account_ref');
      // No decision is admitted for that account: denied before effect.
      await expect(run(service, operation, dto)).rejects.toMatchObject({
        code: expect.stringMatching(/^PROVIDER\./),
      });
      expect(fixture.calls).toHaveLength(0);
      expect(db.operation_intents.rows).toHaveLength(0);
      expectNoCanaryAnywhere(db, [], logs);
    }
  });

  it('FR-011 a provider token carrying a credential canary is stored only as ciphertext, digest and masked brand/last4', async () => {
    const fixture = new PatchedFixtureProvider(
      (r) =>
        r.providerToken
          ? { ...r, providerToken: CREDENTIAL_CANARY, cardBrand: 'Visa', cardLast4: '4242' }
          : r,
      { TOKENIZE: 'SUCCEEDED' },
    );
    const { db, service } = setup(fixture);
    const views = await run(service, 'TOKENIZE', dtoFor('TOKENIZE'));
    expect(views[0].state).toBe('SUCCEEDED');
    expect(views[0].hosted_entry_ref).toMatch(/^fixture-hosted-/);

    expect(db.payment_methods_tokens.rows).toHaveLength(1);
    const token = db.payment_methods_tokens.rows[0];
    expect(token).toMatchObject({
      tenant_id: T,
      organization_id: S,
      payer_id: PAYER,
      intent_ref: views[0].id,
      provider: 'fixture',
      provider_token_digest: createHash('sha256').update(CREDENTIAL_CANARY).digest('hex'),
      brand_last4_masked: 'Visa ****4242',
    });
    expect(String(token.provider_token_ciphertext)).toMatch(/^ciphertext:/);
    // Only these columns: no PAN, expiry, CVV or plaintext token column.
    const allowed = new Set([
      'id',
      'version',
      'created_at',
      'updated_at',
      'revoked_at',
      'approved_by',
      'provider_ref',
      'tenant_id',
      'organization_id',
      'payer_id',
      'intent_ref',
      'provider',
      'provider_token_ciphertext',
      'provider_token_digest',
      'brand_last4_masked',
    ]);
    expect(Object.keys(token).filter((k) => !allowed.has(k))).toEqual([]);
    expectNoCanaryAnywhere(db, views, logs);
  });

  it('FR-011 a masked hint that smuggles a longer number is dropped, never stored', async () => {
    const fixture = new PatchedFixtureProvider(
      (r) => (r.providerToken ? { ...r, cardBrand: 'Visa', cardLast4: '42424242' } : r),
      { TOKENIZE: 'SUCCEEDED' },
    );
    const { db, service } = setup(fixture);
    await run(service, 'TOKENIZE', dtoFor('TOKENIZE'));
    expect(db.payment_methods_tokens.rows).toHaveLength(1);
    expect(db.payment_methods_tokens.rows[0].brand_last4_masked).toBeNull();
  });

  describe('a token already bound elsewhere is rejected and alerted', () => {
    const SHARED_TOKEN = 'tok_shared_f75';
    const sharedTokenProvider = () =>
      new PatchedFixtureProvider(
        (r) => (r.providerToken ? { ...r, providerToken: SHARED_TOKEN } : r),
        { TOKENIZE: 'SUCCEEDED' },
      );

    it('FR-011 rejects a token already bound to another payer in the same tenant', async () => {
      const { db, service } = setup(sharedTokenProvider());
      const first = await service.startTokenization(PREPARER, dtoFor('TOKENIZE') as never);
      expect(first.state).toBe('SUCCEEDED');
      const second = await service.startTokenization(
        PREPARER,
        dtoFor('TOKENIZE', { payer_id: OTHER_PAYER }) as never,
      );
      expect(second.state).toBe('FAILED');
      expect(second.hosted_entry_ref ?? null).toBeNull();
      expect(db.payment_methods_tokens.rows).toHaveLength(1);
      expect(db.payment_methods_tokens.rows[0]).toMatchObject({ payer_id: PAYER, intent_ref: first.id });
      expect(
        db.audit_logs.rows.filter((r) => r.resource_id === second.id).map((r) => r.action),
      ).toContain('operation.quarantined');
    });

    it('FR-011 rejects a token already bound to a payer in another tenant', async () => {
      const { db, service } = setup(sharedTokenProvider());
      seedDecisions(db, T2);
      const first = await service.startTokenization(PREPARER, dtoFor('TOKENIZE') as never);
      expect(first.state).toBe('SUCCEEDED');
      const otherTenant = actor('efefefef-efef-4fef-8fef-efefefefefef', T2);
      const second = await service.startTokenization(
        otherTenant,
        dtoFor('TOKENIZE', { payer_id: OTHER_PAYER }) as never,
      );
      expect(second.state).toBe('FAILED');
      expect(db.payment_methods_tokens.rows).toHaveLength(1);
      expect(db.payment_methods_tokens.rows[0]).toMatchObject({ tenant_id: T, payer_id: PAYER });
      expect(
        db.audit_logs.rows
          .filter((r) => r.tenant_id === T2 && r.resource_id === second.id)
          .map((r) => r.action),
      ).toContain('operation.quarantined');
    });
  });
});

describe('FR-011 portal payment-operations screens render no card or PAN input', () => {
  const portalDir = resolve(__dirname, '../../../apps/portal/src/pages/finance/payment-operations');
  // The canonical backend runner mounts backend/ only; the scan runs wherever
  // the portal tree is present (local mirror and CI checkout).
  const present = existsSync(portalDir);

  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) return sources(full);
      if (!/\.(tsx?|jsx?)$/.test(name)) return [];
      if (/\.test\.|\.spec\.|test-helpers/.test(name)) return [];
      return [full];
    });

  const CARD_FIELD = [
    /<\s*(?:input|TextField|InputBase|OutlinedInput|FilledInput|Input)\b/,
    /\b(?:TextField|InputBase|OutlinedInput|FilledInput)\b/,
    /card[_\s-]?number|cardNumber|\bpan\b|\bcvv2?\b|\bcvc\b/i,
    /exp(?:iry|iration|_month|_year|Month|Year)\b/i,
    /autoComplete\s*=\s*["'{]?\s*["']?cc-/i,
  ];

  (present ? it : it.skip)('FR-011 no card field, PAN input or card-number literal exists', () => {
    const files = sources(portalDir);
    expect(files.length).toBeGreaterThan(0);
    const findings: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const pattern of CARD_FIELD) {
        if (pattern.test(text)) findings.push(`${file}: ${pattern}`);
      }
      if (containsCardNumber(text)) findings.push(`${file}: card-number literal`);
    }
    expect(findings).toEqual([]);
  });
});
