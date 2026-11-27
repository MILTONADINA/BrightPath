/**
 * FR-013 (BP-BLUEPRINT-0450-PAYOUT-001, INV-MONEY-002, INV-MONEY-004) and
 * SC-005: every amount is exact integer minor units with an explicit ISO
 * currency; provider unit rules apply only to the provider-bound amount; no
 * amount is a binary float anywhere in the four operation paths and every
 * money row names its currency.
 *
 * Proved here:
 * - the request DTOs reject JSON numbers, decimals, exponents, negatives,
 *   zero, leading zeros, over-long values and a missing, lowercase or
 *   malformed ISO currency; tokenization carries no amount at all;
 * - the service refuses a non-string amount or unsupported currency even if
 *   the validation pipe were bypassed (defence in depth);
 * - an amount above 2^53 survives every stage exactly: bigint in the intent,
 *   effect and mandate/payout rows, the same string in the provider-bound
 *   request, and a string with its currency in the response view.
 *
 * Drives the real service through the FixtureProvider and the fake prisma.
 */
import { Prisma } from '@prisma/client';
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
import {
  type MoneyOperation,
  type SeparatedOperation,
  SEPARATED_OPERATIONS,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import type {
  ProviderOperationActor,
  ProviderOperationView,
} from './provider-money-messages-identity.helper';
import {
  ProviderMandateCreateDto,
  ProviderOperationViewDto,
  ProviderPayoutCreateDto,
  ProviderPromptCreateDto,
  ProviderTokenizationSessionDto,
} from './dto/provider-money-messages-identity.dto';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

/** Above Number.MAX_SAFE_INTEGER: any float round trip changes it. */
const HUGE = '900719925474099993';

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
  'finance.prompt.send': ['finance'],
  'finance.tokenize.start': ['finance'],
  'finance.operation.read': ['finance'],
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
  return `f1f1f1f1-f1f1-4f1f-8f1f-${seq.toString(16).padStart(12, 'f')}`;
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

function setup() {
  const db = createProviderOperationFakePrisma();
  for (const op of SEPARATED_OPERATIONS) seedDecision(db, op);
  const fixture = new FixtureProvider({
    MANDATE: 'SUCCEEDED',
    PAYOUT: 'SUCCEEDED',
    PROMPT: 'SUCCEEDED',
    TOKENIZE: 'SUCCEEDED',
  });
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
  };
}

type Dto = Record<string, unknown>;

const common = () => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
});

const MONEY_DTOS = [
  [
    'MANDATE',
    ProviderMandateCreateDto,
    (): Dto => ({
      ...common(),
      amount_minor: '150000',
      currency: 'KES',
      payer_id: PAYER,
    }),
  ],
  [
    'PAYOUT',
    ProviderPayoutCreateDto,
    (): Dto => ({
      ...common(),
      amount_minor: '150000',
      currency: 'KES',
      recipient_ref: 'rcpt-1',
    }),
  ],
  [
    'PROMPT',
    ProviderPromptCreateDto,
    (): Dto => ({
      ...common(),
      amount_minor: '150000',
      currency: 'KES',
      payer_id: PAYER,
      obligation_ref: 'inv-1',
    }),
  ],
] as const;

async function errorsOf(cls: new () => object, dto: Dto): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, dto), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property).sort();
}

const BAD_AMOUNTS: ReadonlyArray<[string, unknown]> = [
  ['a JSON number', 150000],
  ['a JSON float', 1500.5],
  ['a decimal string', '1500.50'],
  ['a trailing-zero decimal', '1500.0'],
  ['an exponent', '1.5e5'],
  ['a negative', '-150000'],
  ['zero', '0'],
  ['a leading zero', '0150000'],
  ['a padded value', ' 150000'],
  ['a thousands separator', '150,000'],
  ['nineteen digits', '1000000000000000000'],
  ['an empty string', ''],
  ['null', null],
  ['a bigint-looking suffix', '150000n'],
];

const BAD_CURRENCIES: ReadonlyArray<[string, unknown]> = [
  ['lowercase', 'kes'],
  ['mixed case', 'Kes'],
  ['two letters', 'KE'],
  ['four letters', 'KESX'],
  ['digits', '404'],
  ['a number', 404],
  ['empty', ''],
  ['null', null],
];

describe('FR-013 (BP-BLUEPRINT-0450-PAYOUT-001) request DTOs accept only exact minor units with an explicit ISO currency', () => {
  describe.each(MONEY_DTOS)('%s', (_op, cls, valid) => {
    it('FR-013 accepts a positive integer minor-unit string with an uppercase ISO currency', async () => {
      expect(await errorsOf(cls, valid())).toEqual([]);
      expect(
        await errorsOf(cls, { ...valid(), amount_minor: '999999999999999999' }),
      ).toEqual([]);
    });

    it.each(BAD_AMOUNTS)(
      'FR-013 rejects %s as the amount',
      async (_label, amount) => {
        expect(
          await errorsOf(cls, { ...valid(), amount_minor: amount }),
        ).toEqual(['amount_minor']);
      },
    );

    it('FR-013 rejects a missing amount', async () => {
      const dto = valid();
      delete dto.amount_minor;
      expect(await errorsOf(cls, dto)).toEqual(['amount_minor']);
    });

    it.each(BAD_CURRENCIES)(
      'FR-013 rejects a %s currency',
      async (_label, currency) => {
        expect(await errorsOf(cls, { ...valid(), currency })).toEqual([
          'currency',
        ]);
      },
    );

    it('FR-013 rejects a missing currency', async () => {
      const dto = valid();
      delete dto.currency;
      expect(await errorsOf(cls, dto)).toEqual(['currency']);
    });

    it('FR-013 keeps the amount a string after transformation (never coerced to a number)', () => {
      const instance = plainToInstance(
        cls as new () => object,
        valid(),
      ) as unknown as Dto;
      expect(typeof instance.amount_minor).toBe('string');
    });
  });

  it('FR-013 tokenization moves no money and accepts no amount or currency', async () => {
    const dto = { ...common(), payer_id: PAYER };
    expect(await errorsOf(ProviderTokenizationSessionDto, dto)).toEqual([]);
    expect(
      await errorsOf(ProviderTokenizationSessionDto, {
        ...dto,
        amount_minor: '100',
        currency: 'KES',
      }),
    ).toEqual(['amount_minor', 'currency']);
  });
});

describe('FR-013 (BP-BLUEPRINT-0450-PAYOUT-001) the service refuses an inexact amount even if the pipe were bypassed', () => {
  it.each([
    ['a JSON number', { amount_minor: 150000 }],
    ['a float', { amount_minor: 1500.5 }],
    ['a decimal string', { amount_minor: '1500.50' }],
    ['a negative', { amount_minor: '-1' }],
    ['zero', { amount_minor: '0' }],
    ['a missing currency', { currency: undefined }],
    ['an unsupported ISO-shaped currency', { currency: 'ZZZ' }],
  ] as const)(
    'FR-013 %s is PAYMENT.INVALID_AMOUNT with no row and no provider call',
    async (_label, change) => {
      const { db, fixture, service } = setup();
      for (const op of ['MANDATE', 'PAYOUT', 'PROMPT'] as const) {
        const dto = { ...MONEY_DTOS.find(([o]) => o === op)![2](), ...change };
        const call =
          op === 'MANDATE'
            ? service.createMandate(PREPARER, dto as never)
            : op === 'PAYOUT'
              ? service.createPayout(PREPARER, dto as never)
              : service.createPrompt(PREPARER, dto as never);
        await expect(call).rejects.toMatchObject({
          code: 'PAYMENT.INVALID_AMOUNT',
        });
      }
      expect(db.operation_intents.rows).toHaveLength(0);
      expect(db.operation_effects.rows).toHaveLength(0);
      expect(db.mandates.rows).toHaveLength(0);
      expect(db.payouts.rows).toHaveLength(0);
      expect(fixture.calls).toHaveLength(0);
    },
  );
});

/** Run one operation end to end (payout: create + approve). */
async function run(
  service: ProviderMoneyMessagesIdentityService,
  operation: SeparatedOperation,
): Promise<ProviderOperationView> {
  const money = { amount_minor: HUGE, currency: 'KES' };
  switch (operation) {
    case 'MANDATE':
      return service.createMandate(PREPARER, {
        ...common(),
        ...money,
        payer_id: PAYER,
      } as never);
    case 'PAYOUT': {
      const requested = await service.createPayout(PREPARER, {
        ...common(),
        ...money,
        recipient_ref: 'rcpt-1',
      } as never);
      expect(requested.amount_minor).toBe(HUGE);
      return service.approvePayout(APPROVER, requested.id, {
        intent_id: uuid(),
      });
    }
    case 'PROMPT':
      return service.createPrompt(PREPARER, {
        ...common(),
        ...money,
        payer_id: PAYER,
        obligation_ref: PROMPT_INVOICE,
      } as never);
    default:
      return service.startTokenization(PREPARER, {
        ...common(),
        payer_id: PAYER,
      } as never);
  }
}

/**
 * Feature 75 FR-014: a PROMPT always collects a payable invoice of the same
 * tenant and school, in the intent's exact currency, with enough unreserved
 * headroom. The invoice owes exactly HUGE minor units, so the exact amount
 * still fits and any float drift would break the reservation arithmetic.
 */
const PROMPT_INVOICE = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
function seedPromptInvoice(db: ProviderOperationFakePrisma): void {
  db.invoices.rows.push({
    id: PROMPT_INVOICE,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal(`${HUGE.slice(0, -2)}.${HUGE.slice(-2)}`),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
  });
}

/** Every value under an amount-like key, from every stored row. */
function amountValues(db: ProviderOperationFakePrisma): unknown[] {
  return db.allRows().flatMap((row) =>
    Object.entries(row)
      .filter(([k]) => /amount/i.test(k))
      .map(([, v]) => v),
  );
}

describe('SC-005 no binary float in any of the four operation paths', () => {
  it.each(SEPARATED_OPERATIONS.map((op) => [op]))(
    'SC-005 %s keeps the amount exact end to end and names its currency',
    async (operation) => {
      const { db, fixture, service } = setup();
      if (operation === 'PROMPT') seedPromptInvoice(db);
      const view = await run(service, operation);
      expect(view.state).toBe('SUCCEEDED');

      const intent = db.operation_intents.rows[0];
      const effect = db.operation_effects.rows[0];
      const sent = fixture.calls.find((c) => c.kind === 'dispatch')!.request;

      if (operation === 'TOKENIZE') {
        expect(intent.amount_minor).toBeNull();
        expect(intent.currency).toBeNull();
        expect(sent.amountMinor).toBeNull();
        expect(sent.currency).toBeNull();
        expect(view.amount_minor).toBeNull();
        expect(view.currency).toBeNull();
      } else {
        // Store: bigint, exact, beyond 2^53.
        expect(typeof intent.amount_minor).toBe('bigint');
        expect(intent.amount_minor).toBe(BigInt(HUGE));
        expect(intent.currency).toBe('KES');
        expect(effect.currency).toBe('KES');
        // Provider-bound amount: the one place provider unit rules may apply.
        // BrightPath hands over the exact minor-unit string, unconverted.
        expect(typeof sent.amountMinor).toBe('string');
        expect(sent.amountMinor).toBe(HUGE);
        expect(sent.currency).toBe('KES');
        // Response: string amount with its currency.
        expect(view.amount_minor).toBe(HUGE);
        expect(view.currency).toBe('KES');
        expect(JSON.stringify(view)).toContain(`"amount_minor":"${HUGE}"`);
      }

      const record =
        operation === 'MANDATE'
          ? db.mandates.rows
          : operation === 'PAYOUT'
            ? db.payouts.rows
            : [];
      for (const row of record) {
        expect(typeof row.amount_minor).toBe('bigint');
        expect(row.amount_minor).toBe(BigInt(HUGE));
        expect(row.currency).toBe('KES');
      }
      expect(record).toHaveLength(
        operation === 'MANDATE' || operation === 'PAYOUT' ? 1 : 0,
      );

      // No stored amount is ever a JS number (binary float). The seeded
      // invoice columns are exact @db.Decimal values, as Prisma returns them.
      for (const value of amountValues(db)) {
        expect(typeof value).not.toBe('number');
        expect(
          typeof value === 'bigint' ||
            value === null ||
            typeof value === 'string' ||
            Prisma.Decimal.isDecimal(value),
        ).toBe(true);
      }
      // Every money row with an amount names its currency.
      for (const row of db.allRows()) {
        if (row.amount_minor !== undefined && row.amount_minor !== null) {
          expect(typeof row.currency).toBe('string');
          expect(row.currency).toMatch(/^[A-Z]{3}$/);
        }
      }
    },
  );

  it('SC-005 currency is normalised to uppercase before it is stored or sent', async () => {
    const { db, fixture, service } = setup();
    const view = await service.createMandate(PREPARER, {
      ...common(),
      amount_minor: '150000',
      currency: 'kes',
      payer_id: PAYER,
    } as never);
    expect(view.currency).toBe('KES');
    expect(db.operation_intents.rows[0].currency).toBe('KES');
    expect(fixture.calls[0].request.currency).toBe('KES');
  });

  it('SC-005 a provider reporting a different currency is quarantined, never converted (Edge Cases)', async () => {
    const db = createProviderOperationFakePrisma();
    seedDecision(db, 'PAYOUT');
    const fixture = new FixtureProvider(
      { PAYOUT: 'SUCCEEDED' },
      { currency: 'USD' },
    );
    const encryption = {
      encrypt: (v: string) => `ciphertext:${v.length}`,
    } as unknown as EncryptionService;
    const service = new ProviderMoneyMessagesIdentityService(
      db as unknown as PrismaService,
      encryption,
      fixture,
      GRANTS,
      approvingFixtureEntitlements(),
    );
    const requested = await service.createPayout(PREPARER, {
      ...common(),
      amount_minor: '50000',
      currency: 'KES',
      recipient_ref: 'rcpt-1',
    } as never);
    const result = await service.approvePayout(APPROVER, requested.id, {
      intent_id: uuid(),
    });
    expect(result.state).toBe('FAILED');
    expect(result).toMatchObject({ amount_minor: '50000', currency: 'KES' });
    expect(db.payouts.rows[0]).toMatchObject({
      amount_minor: 50000n,
      currency: 'KES',
      status: 'FAILED',
    });
    expect(db.audit_logs.rows.map((r) => r.action)).toContain(
      'operation.quarantined',
    );
  });

  it('SC-005 the response contract documents money as a string with a nullable currency', () => {
    const view: ProviderOperationViewDto = {
      id: uuid(),
      intent_id: uuid(),
      operation: 'PAYOUT',
      organization_id: S,
      state: 'SUCCEEDED',
      effect_id: uuid(),
      provider_reference: 'ref-1',
      amount_minor: HUGE,
      currency: 'KES',
      created_at: new Date(0).toISOString(),
      updated_at: new Date(0).toISOString(),
    };
    const parsed = JSON.parse(JSON.stringify(view)) as Dto;
    expect(parsed.amount_minor).toBe(HUGE);
    expect(typeof parsed.amount_minor).toBe('string');
  });
});
