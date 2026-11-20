/**
 * FR-007 (BP-BLUEPRINT-0450-TOKENIZE-001): card tokenization is an
 * independently admitted exact operation with the same properties as FR-001.
 * TOKENIZE carries no amount, so its decisions are currency-free: it is
 * admitted ONLY by its own TOKENIZE decision naming the same provider,
 * account, environment, country, tenant and school with currency NULL,
 * inside the validity window. Proving collection or refund (including the
 * card collection behind POST /finance/stripe/create-intent) never admits it,
 * and every denial writes no intent or token and reaches the provider zero
 * times (SC-002).
 *
 * Exercised through the real route path: ProviderMoneyMessagesIdentityController
 * (POST /finance/tokenization/sessions) -> service -> submitProviderOperation,
 * over the in-memory provider-operation store and the FixtureProvider.
 */
import { PATH_METADATA } from '@nestjs/common/constants';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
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
  type ProviderOperationDecisionFacts,
  type ProviderOperationRequest,
  admitProviderOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import type { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import type { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import type { FinanceMomoService } from './finance-momo.service';
import type { BankTransferService } from './bank-transfer.service';
import { LEGACY_PROMPT_ADMISSION_KEY } from './legacy-prompt-admission.guard';
import type { ProviderTokenizationSessionDto } from './dto/provider-money-messages-identity.dto';

const T = 'a7a7a7a7-a7a7-4a7a-8a7a-a7a7a7a7a7a7';
const OTHER_T = 'b7b7b7b7-b7b7-4b7b-8b7b-b7b7b7b7b7b7';
const S = 'c7c7c7c7-c7c7-4c7c-8c7c-c7c7c7c7c7c7';
const OTHER_S = 'd7d7d7d7-d7d7-4d7d-8d7d-d7d7d7d7d7d7';
const PAYER = 'e7e7e7e7-e7e7-4e7e-8e7e-e7e7e7e7e7e7';
const ACTOR = 'f7f7f7f7-f7f7-4f7f-8f7f-f7f7f7f7f7f7';
const INVOICE = '07070707-0707-4707-8707-070707070707';
const NOW = new Date();
const HOUR = 3_600_000;

const GRANTS: ProviderOperationGrantTable = {
  'finance.tokenize.start': ['finance'],
};

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `07070707-0707-4707-8707-${seq.toString(16).padStart(12, 'a')}`;
};

const decisionRow = (
  operation: MoneyOperation,
  over: Record<string, unknown> = {},
) => ({
  id: `dec-${operation}-${uuid()}`,
  tenant_id: T,
  organization_id: S,
  family: 'MONEY',
  operation,
  provider: 'stripe',
  product_version: 'fixture-1',
  account_ref: 'acct_stripe_1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: operation === 'TOKENIZE' ? null : 'KES',
  evidence_digest: 'fixture',
  valid_from: new Date(NOW.getTime() - 24 * HOUR),
  valid_to: new Date(NOW.getTime() + 24 * HOUR),
  revoked_at: null,
  ...over,
});

function setup(rows: Record<string, unknown>[]) {
  const db = createProviderOperationFakePrisma();
  db.provider_operation_decisions.rows.push(...rows);
  const fixture = new FixtureProvider({ TOKENIZE: 'SUCCEEDED' });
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
  return {
    db,
    fixture,
    controller: new ProviderMoneyMessagesIdentityController(service),
  };
}

const req = (tenantId = T): RoleScopedRequest =>
  ({
    user: { sub: ACTOR, tenant_id: tenantId },
    tenantId,
    roleRows: [{ role: 'finance', organization_id: null }],
    organizationScope: { tenantWide: true, organizationIds: [] },
    authorizedRoles: ['finance'],
  }) as unknown as RoleScopedRequest;

const tokenDto = (
  over: Partial<ProviderTokenizationSessionDto> = {},
): ProviderTokenizationSessionDto => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'stripe',
  account_ref: 'acct_stripe_1',
  environment: 'SANDBOX',
  country: 'KE',
  payer_id: PAYER,
  ...over,
});

function expectDeniedBeforeEffect(
  db: ProviderOperationFakePrisma,
  fixture: FixtureProvider,
): void {
  expect(fixture.calls).toHaveLength(0);
  expect(db.operation_intents.rows).toHaveLength(0);
  expect(db.operation_effects.rows).toHaveLength(0);
  expect(db.payment_methods_tokens.rows).toHaveLength(0);
  expect(db.audit_logs.rows.map((r) => r.action)).toEqual([
    'operation.admission.denied',
  ]);
  expect(db.audit_logs.rows[0]).toMatchObject({
    changes: { operation: 'TOKENIZE', decision_id: null },
  });
}

const pureRequest = (
  over: Partial<ProviderOperationRequest> = {},
): ProviderOperationRequest => ({
  key: { family: 'MONEY', operation: 'TOKENIZE' },
  tenantId: T,
  organizationId: S,
  provider: 'stripe',
  accountRef: 'acct_stripe_1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: null,
  ...over,
});

const facts = (
  operation: MoneyOperation,
  over: Partial<ProviderOperationDecisionFacts> = {},
): ProviderOperationDecisionFacts => ({
  id: `dec-${operation}`,
  tenantId: T,
  organizationId: S,
  family: 'MONEY',
  operation,
  provider: 'stripe',
  accountRef: 'acct_stripe_1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: operation === 'TOKENIZE' ? null : 'KES',
  validFrom: new Date(NOW.getTime() - HOUR),
  validTo: new Date(NOW.getTime() + HOUR),
  revokedAt: null,
  ...over,
});

describe('FR-007 (BP-BLUEPRINT-0450-TOKENIZE-001) card tokenization is admitted only by its own exact, currency-free decision', () => {
  it('its own exact TOKENIZE decision admits it, bound to that decision, dispatched once', async () => {
    const own = decisionRow('TOKENIZE');
    const { db, fixture, controller } = setup([
      decisionRow('COLLECTION'),
      decisionRow('REFUND'),
      own,
    ]);
    const view = await controller.startTokenization(req(), tokenDto());
    expect(view).toMatchObject({
      operation: 'TOKENIZE',
      amount_minor: null,
      currency: null,
    });
    expect(db.operation_intents.rows).toHaveLength(1);
    expect(db.operation_intents.rows[0]).toMatchObject({
      tenant_id: T,
      organization_id: S,
      operation: 'TOKENIZE',
      decision_id: own.id,
      currency: null,
    });
    expect(fixture.dispatchCount('TOKENIZE')).toBe(1);
    expect(fixture.dispatchCount()).toBe(1);
  });

  it.each<[string, MoneyOperation[]]>([
    ['a COLLECTION decision', ['COLLECTION']],
    ['a REFUND decision', ['REFUND']],
    ['COLLECTION and REFUND decisions', ['COLLECTION', 'REFUND']],
    [
      'every sibling decision',
      ['COLLECTION', 'REFUND', 'MANDATE', 'PAYOUT', 'PROMPT'],
    ],
  ])(
    '%s for the same provider and account does not admit it; nothing is written or sent',
    async (_label, siblings) => {
      const { db, fixture, controller } = setup(
        siblings.map((op) => decisionRow(op)),
      );
      await expect(
        controller.startTokenization(req(), tokenDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        status: 403,
      });
      expectDeniedBeforeEffect(db, fixture);
      expect(db.audit_logs.rows[0]).toMatchObject({
        status: 'operation_not_admitted',
      });
    },
  );

  it.each<[string, Partial<ProviderTokenizationSessionDto>, string, number]>([
    ['provider', { provider: 'other-psp' }, 'PROVIDER.ACCOUNT.MISMATCH', 403],
    [
      'account',
      { account_ref: 'acct_stripe_9' },
      'PROVIDER.ACCOUNT.MISMATCH',
      403,
    ],
    [
      'environment',
      { environment: 'LIVE' },
      'PROVIDER.OPERATION.NOT_ADMITTED',
      403,
    ],
    ['country', { country: 'NG' }, 'PROVIDER.OPERATION.NOT_ADMITTED', 403],
    [
      'school',
      { organization_id: OTHER_S },
      'PROVIDER.OPERATION.NOT_ADMITTED',
      403,
    ],
  ])(
    'a different %s than the decision denies before effect',
    async (_label, change, code, status) => {
      const { db, fixture, controller } = setup([decisionRow('TOKENIZE')]);
      await expect(
        controller.startTokenization(req(), tokenDto(change)),
      ).rejects.toMatchObject({
        code,
        status,
      });
      expectDeniedBeforeEffect(db, fixture);
    },
  );

  it('a TOKENIZE decision that names a currency is not the currency-free decision and does not admit', async () => {
    const { db, fixture, controller } = setup([
      decisionRow('TOKENIZE', { currency: 'KES' }),
    ]);
    await expect(
      controller.startTokenization(req(), tokenDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      status: 403,
    });
    expectDeniedBeforeEffect(db, fixture);
    expect(db.audit_logs.rows[0]).toMatchObject({
      status: 'currency_mismatch',
    });
  });

  it('another tenant cannot use this tenant decision', async () => {
    const { db, fixture, controller } = setup([decisionRow('TOKENIZE')]);
    await expect(
      controller.startTokenization(req(OTHER_T), tokenDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      status: 403,
    });
    expectDeniedBeforeEffect(db, fixture);
  });

  it.each<[string, Record<string, unknown>]>([
    ['after its validity window', { valid_to: new Date(NOW.getTime() - HOUR) }],
    [
      'before its validity window',
      { valid_from: new Date(NOW.getTime() + HOUR) },
    ],
    ['once revoked', { revoked_at: new Date(NOW.getTime() - HOUR) }],
  ])(
    'its own decision %s denies with AUTHORITY_STALE before effect',
    async (_label, over) => {
      const { db, fixture, controller } = setup([
        decisionRow('TOKENIZE', over),
      ]);
      await expect(
        controller.startTokenization(req(), tokenDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
        status: 409,
      });
      expectDeniedBeforeEffect(db, fixture);
    },
  );

  describe('POST /finance/stripe/create-intent (card collection) admits no TOKENIZE', () => {
    function gatewayController() {
      const stripeSvc = {
        createStripeIntent: jest
          .fn()
          .mockResolvedValue({ clientSecret: 'cs_x', paymentIntentId: 'pi_x' }),
      };
      const controller = new FinanceGatewayPaymentsController(
        {} as unknown as FinanceGatewayPaymentsService,
        stripeSvc as unknown as FinanceGatewayStripeService,
        {} as unknown as FinanceMomoService,
        {} as unknown as BankTransferService,
      );
      return { controller, stripeSvc };
    }

    it('the collection route carries no tokenization admission and is not the tokenization route', () => {
      const handler = FinanceGatewayPaymentsController.prototype.stripe;
      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
        'stripe/create-intent',
      );
      expect(
        Reflect.getMetadata(LEGACY_PROMPT_ADMISSION_KEY, handler),
      ).toBeUndefined();
      expect(
        Reflect.getMetadata(
          PATH_METADATA,
          ProviderMoneyMessagesIdentityController.prototype.startTokenization,
        ),
      ).toBe('tokenization/sessions');
    });

    it('a card collection intent creates no TOKENIZE intent, token or provider call', async () => {
      const { db, fixture } = setup([decisionRow('COLLECTION')]);
      const { controller, stripeSvc } = gatewayController();
      await controller.stripe(req(), { invoiceId: INVOICE, amount: '5000.00' });
      // The collection route only delegates to the collection service.
      expect(stripeSvc.createStripeIntent).toHaveBeenCalledTimes(1);
      expect(db.operation_intents.rows).toHaveLength(0);
      expect(db.payment_methods_tokens.rows).toHaveLength(0);
      expect(fixture.dispatchCount('TOKENIZE')).toBe(0);
    });

    it('the stripe COLLECTION decision that card collection runs on never admits tokenization', async () => {
      const { db, fixture, controller } = setup([
        decisionRow('COLLECTION'),
        decisionRow('REFUND'),
      ]);
      const { controller: gateway } = gatewayController();
      await gateway.stripe(req(), { invoiceId: INVOICE, amount: '5000.00' });
      await expect(
        controller.startTokenization(req(), tokenDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      });
      expectDeniedBeforeEffect(db, fixture);
      expect(
        admitProviderOperation(
          pureRequest(),
          [facts('COLLECTION'), facts('REFUND')],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'operation_not_admitted' });
    });
  });

  describe('pure verdict', () => {
    it('a currency-free TOKENIZE request is admitted by a currency-free TOKENIZE decision', () => {
      expect(
        admitProviderOperation(pureRequest(), [facts('TOKENIZE')], NOW),
      ).toEqual({
        outcome: 'allow',
        decisionId: 'dec-TOKENIZE',
      });
    });

    it('a currency on either side breaks the exact currency-free match', () => {
      expect(
        admitProviderOperation(
          pureRequest(),
          [facts('TOKENIZE', { currency: 'KES' })],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'currency_mismatch' });
      expect(
        admitProviderOperation(
          pureRequest({ currency: 'KES' }),
          [facts('TOKENIZE')],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'currency_mismatch' });
    });
  });
});
