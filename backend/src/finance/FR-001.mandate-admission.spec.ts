/**
 * FR-001 (BP-BLUEPRINT-0450-MANDATE-001): a recurring mandate is an
 * independently admitted exact operation. It is admitted ONLY by its own
 * MANDATE decision naming the same provider, account, environment, country,
 * currency, tenant and school, inside that decision's validity window.
 * Proving collection or refund for the very same provider and account never
 * admits it, and every denial writes no intent and reaches the provider zero
 * times (SC-002).
 *
 * Exercised through the real route path: ProviderMoneyMessagesIdentityController
 * (POST /finance/mandates) -> service -> submitProviderOperation, over the
 * in-memory provider-operation store and the FixtureProvider.
 */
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
import type { ProviderMandateCreateDto } from './dto/provider-money-messages-identity.dto';

const T = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const OTHER_T = 'b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1';
const S = 'c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1';
const OTHER_S = 'd1d1d1d1-d1d1-4d1d-8d1d-d1d1d1d1d1d1';
const PAYER = 'e1e1e1e1-e1e1-4e1e-8e1e-e1e1e1e1e1e1';
const ACTOR = 'f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1';
const NOW = new Date();
const HOUR = 3_600_000;

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
};

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `01010101-0101-4101-8101-${seq.toString(16).padStart(12, '0')}`;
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
  provider: 'fixture',
  product_version: 'fixture-1',
  account_ref: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  evidence_digest: 'fixture',
  valid_from: new Date(NOW.getTime() - 24 * HOUR),
  valid_to: new Date(NOW.getTime() + 24 * HOUR),
  revoked_at: null,
  ...over,
});

function setup(rows: Record<string, unknown>[]) {
  const db = createProviderOperationFakePrisma();
  db.provider_operation_decisions.rows.push(...rows);
  const fixture = new FixtureProvider({ MANDATE: 'SUCCEEDED' });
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
  }) as unknown as RoleScopedRequest;

const mandateDto = (
  over: Partial<ProviderMandateCreateDto> = {},
): ProviderMandateCreateDto => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  amount_minor: '250000',
  currency: 'KES',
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
  expect(db.mandates.rows).toHaveLength(0);
  expect(db.audit_logs.rows.map((r) => r.action)).toEqual([
    'operation.admission.denied',
  ]);
  expect(db.audit_logs.rows[0]).toMatchObject({
    changes: { operation: 'MANDATE', decision_id: null },
  });
}

const pureRequest = (
  over: Partial<ProviderOperationRequest> = {},
): ProviderOperationRequest => ({
  key: { family: 'MONEY', operation: 'MANDATE' },
  tenantId: T,
  organizationId: S,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  ...over,
});

const facts = (
  operation: MoneyOperation,
  over: Partial<ProviderOperationDecisionFacts> = {},
) => ({
  id: `dec-${operation}`,
  tenantId: T,
  organizationId: S,
  family: 'MONEY' as const,
  operation,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  currency: 'KES',
  validFrom: new Date(NOW.getTime() - HOUR),
  validTo: new Date(NOW.getTime() + HOUR),
  revokedAt: null,
  ...over,
});

describe('FR-001 (BP-BLUEPRINT-0450-MANDATE-001) a recurring mandate is admitted only by its own exact decision', () => {
  it('its own exact MANDATE decision admits it, and the intent is bound to that decision', async () => {
    const own = decisionRow('MANDATE');
    const { db, fixture, controller } = setup([
      decisionRow('COLLECTION'),
      decisionRow('REFUND'),
      own,
    ]);
    const view = await controller.createMandate(req(), mandateDto());
    expect(view).toMatchObject({
      operation: 'MANDATE',
      state: 'SUCCEEDED',
      currency: 'KES',
    });
    expect(db.operation_intents.rows).toHaveLength(1);
    expect(db.operation_intents.rows[0]).toMatchObject({
      tenant_id: T,
      organization_id: S,
      operation: 'MANDATE',
      decision_id: own.id,
    });
    expect(fixture.dispatchCount('MANDATE')).toBe(1);
    expect(fixture.dispatchCount()).toBe(1);
  });

  it.each<[string, MoneyOperation[]]>([
    ['a COLLECTION decision', ['COLLECTION']],
    ['a REFUND decision', ['REFUND']],
    ['COLLECTION and REFUND decisions', ['COLLECTION', 'REFUND']],
    [
      'every sibling decision',
      ['COLLECTION', 'REFUND', 'PAYOUT', 'PROMPT', 'TOKENIZE'],
    ],
  ])(
    '%s for the same provider and account does not admit it; nothing is written or sent',
    async (_label, siblings) => {
      const { db, fixture, controller } = setup(
        siblings.map((op) => decisionRow(op)),
      );
      await expect(
        controller.createMandate(req(), mandateDto()),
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

  it.each<[string, Partial<ProviderMandateCreateDto>, string, number]>([
    ['provider', { provider: 'other-psp' }, 'PROVIDER.ACCOUNT.MISMATCH', 403],
    ['account', { account_ref: 'acct-9' }, 'PROVIDER.ACCOUNT.MISMATCH', 403],
    [
      'environment',
      { environment: 'LIVE' },
      'PROVIDER.OPERATION.NOT_ADMITTED',
      403,
    ],
    ['country', { country: 'TZ' }, 'PROVIDER.OPERATION.NOT_ADMITTED', 403],
    ['currency', { currency: 'TZS' }, 'PROVIDER.OPERATION.NOT_ADMITTED', 403],
    [
      'school',
      { organization_id: OTHER_S },
      'PROVIDER.OPERATION.NOT_ADMITTED',
      403,
    ],
  ])(
    'a different %s than the decision denies before effect',
    async (_label, change, code, status) => {
      const { db, fixture, controller } = setup([decisionRow('MANDATE')]);
      await expect(
        controller.createMandate(req(), mandateDto(change)),
      ).rejects.toMatchObject({
        code,
        status,
      });
      expectDeniedBeforeEffect(db, fixture);
    },
  );

  it('another tenant cannot use this tenant decision', async () => {
    const { db, fixture, controller } = setup([decisionRow('MANDATE')]);
    await expect(
      controller.createMandate(req(OTHER_T), mandateDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      status: 403,
    });
    expectDeniedBeforeEffect(db, fixture);
    expect(db.audit_logs.rows[0]).toMatchObject({ tenant_id: OTHER_T });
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
      const { db, fixture, controller } = setup([decisionRow('MANDATE', over)]);
      await expect(
        controller.createMandate(req(), mandateDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
        status: 409,
      });
      expectDeniedBeforeEffect(db, fixture);
    },
  );

  it('a stale mandate decision is not rescued by a current collection decision', async () => {
    const { db, fixture, controller } = setup([
      decisionRow('MANDATE', { revoked_at: new Date(NOW.getTime() - HOUR) }),
      decisionRow('COLLECTION'),
      decisionRow('REFUND'),
    ]);
    await expect(
      controller.createMandate(req(), mandateDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.AUTHORITY.STALE',
    });
    expectDeniedBeforeEffect(db, fixture);
  });

  describe('pure verdict (admitProviderOperation)', () => {
    it('collection and refund facts with identical fields never admit MANDATE', () => {
      expect(
        admitProviderOperation(
          pureRequest(),
          [facts('COLLECTION'), facts('REFUND')],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'operation_not_admitted' });
    });

    it('the validity window is start-inclusive and end-exclusive', () => {
      const d = facts('MANDATE', {
        validFrom: NOW,
        validTo: new Date(NOW.getTime() + HOUR),
      });
      expect(admitProviderOperation(pureRequest(), [d], NOW)).toEqual({
        outcome: 'allow',
        decisionId: 'dec-MANDATE',
      });
      const ended = facts('MANDATE', {
        validFrom: new Date(NOW.getTime() - HOUR),
        validTo: NOW,
      });
      expect(admitProviderOperation(pureRequest(), [ended], NOW)).toEqual({
        outcome: 'deny',
        reason: 'authority_stale',
      });
    });

    it('a revocation scheduled in the future does not yet deny', () => {
      const d = facts('MANDATE', { revokedAt: new Date(NOW.getTime() + HOUR) });
      expect(admitProviderOperation(pureRequest(), [d], NOW)).toMatchObject({
        outcome: 'allow',
      });
    });

    it('a mandate request without a currency is never admitted', () => {
      expect(
        admitProviderOperation(
          pureRequest({ currency: null }),
          [facts('MANDATE')],
          NOW,
        ),
      ).toEqual({
        outcome: 'deny',
        reason: 'currency_mismatch',
      });
    });
  });
});
