/**
 * FR-003 (BP-BLUEPRINT-0450-PAYOUT-001): a payout is an independently
 * admitted exact operation with the same properties as FR-001. It is admitted
 * ONLY by its own PAYOUT decision naming the same provider, account,
 * environment, country, currency, tenant and school, inside that decision's
 * validity window. Proving collection or refund for the very same provider and
 * account never admits it; every denial writes no intent and reaches the
 * provider zero times (SC-002). Edge case: "Collection-only configuration
 * receives a payout call from a stale client: deny before effect with an audit
 * fact."
 *
 * Exercised through the real route path: ProviderMoneyMessagesIdentityController
 * (POST /finance/payouts) -> service -> submitProviderOperation, over the
 * in-memory provider-operation store and the FixtureProvider. An admitted
 * payout is only REQUESTED; a separate approver dispatches it, and that
 * delayed effect re-derives the same PAYOUT authority first (FR-014).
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
  revalidateBeforeDelayedEffect,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';
import type { ProviderPayoutCreateDto } from './dto/provider-money-messages-identity.dto';

const T = 'a3a3a3a3-a3a3-4a3a-8a3a-a3a3a3a3a3a3';
const OTHER_T = 'b3b3b3b3-b3b3-4b3b-8b3b-b3b3b3b3b3b3';
const S = 'c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3';
const OTHER_S = 'd3d3d3d3-d3d3-4d3d-8d3d-d3d3d3d3d3d3';
const PREPARER = 'e3e3e3e3-e3e3-4e3e-8e3e-e3e3e3e3e3e3';
const APPROVER = 'f3f3f3f3-f3f3-4f3f-8f3f-f3f3f3f3f3f3';
const NOW = new Date();
const HOUR = 3_600_000;

const GRANTS: ProviderOperationGrantTable = {
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
};

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `03030303-0303-4303-8303-${seq.toString(16).padStart(12, '0')}`;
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
  const fixture = new FixtureProvider({ PAYOUT: 'SUCCEEDED' });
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
    service,
    controller: new ProviderMoneyMessagesIdentityController(service),
  };
}

const req = (tenantId = T, sub = PREPARER): RoleScopedRequest =>
  ({
    user: { sub, tenant_id: tenantId },
    tenantId,
    roleRows: [{ role: 'finance', organization_id: null }],
    organizationScope: { tenantWide: true, organizationIds: [] },
  }) as unknown as RoleScopedRequest;

const approver: ProviderOperationActor = {
  tenantId: T,
  userId: APPROVER,
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
};

const payoutDto = (
  over: Partial<ProviderPayoutCreateDto> = {},
): ProviderPayoutCreateDto => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  amount_minor: '75000',
  currency: 'KES',
  recipient_ref: 'rcpt-1',
  ...over,
});

function expectDeniedBeforeEffect(
  db: ProviderOperationFakePrisma,
  fixture: FixtureProvider,
): void {
  expect(fixture.calls).toHaveLength(0);
  expect(db.operation_intents.rows).toHaveLength(0);
  expect(db.operation_effects.rows).toHaveLength(0);
  expect(db.payouts.rows).toHaveLength(0);
  expect(db.audit_logs.rows.map((r) => r.action)).toEqual([
    'operation.admission.denied',
  ]);
  expect(db.audit_logs.rows[0]).toMatchObject({
    changes: { operation: 'PAYOUT', decision_id: null },
  });
}

const pureRequest = (
  over: Partial<ProviderOperationRequest> = {},
): ProviderOperationRequest => ({
  key: { family: 'MONEY', operation: 'PAYOUT' },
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
): ProviderOperationDecisionFacts => ({
  id: `dec-${operation}`,
  tenantId: T,
  organizationId: S,
  family: 'MONEY',
  operation,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  validFrom: new Date(NOW.getTime() - HOUR),
  validTo: new Date(NOW.getTime() + HOUR),
  revokedAt: null,
  ...over,
});

describe('FR-003 (BP-BLUEPRINT-0450-PAYOUT-001) a payout is admitted only by its own exact decision', () => {
  it('its own exact PAYOUT decision admits it as REQUESTED, bound to that decision, unsent', async () => {
    const own = decisionRow('PAYOUT');
    const { db, fixture, controller } = setup([
      decisionRow('COLLECTION'),
      decisionRow('REFUND'),
      own,
    ]);
    const view = await controller.createPayout(req(), payoutDto());
    expect(view).toMatchObject({
      operation: 'PAYOUT',
      state: 'REQUESTED',
      amount_minor: '75000',
    });
    expect(db.operation_intents.rows).toHaveLength(1);
    expect(db.operation_intents.rows[0]).toMatchObject({
      tenant_id: T,
      organization_id: S,
      operation: 'PAYOUT',
      decision_id: own.id,
    });
    // A payout is never sent by its preparer.
    expect(fixture.calls).toHaveLength(0);
  });

  it.each<[string, MoneyOperation[]]>([
    [
      'a COLLECTION decision (stale client on a collection-only configuration)',
      ['COLLECTION'],
    ],
    ['a REFUND decision', ['REFUND']],
    ['COLLECTION and REFUND decisions', ['COLLECTION', 'REFUND']],
    [
      'every sibling decision',
      ['COLLECTION', 'REFUND', 'MANDATE', 'PROMPT', 'TOKENIZE'],
    ],
  ])(
    '%s for the same provider and account does not admit it; nothing is written or sent',
    async (_label, siblings) => {
      const { db, fixture, controller } = setup(
        siblings.map((op) => decisionRow(op)),
      );
      await expect(
        controller.createPayout(req(), payoutDto()),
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

  it.each<[string, Partial<ProviderPayoutCreateDto>, string, number]>([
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
      const { db, fixture, controller } = setup([decisionRow('PAYOUT')]);
      await expect(
        controller.createPayout(req(), payoutDto(change)),
      ).rejects.toMatchObject({
        code,
        status,
      });
      expectDeniedBeforeEffect(db, fixture);
    },
  );

  it('another tenant cannot use this tenant decision', async () => {
    const { db, fixture, controller } = setup([decisionRow('PAYOUT')]);
    await expect(
      controller.createPayout(req(OTHER_T), payoutDto()),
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
      const { db, fixture, controller } = setup([decisionRow('PAYOUT', over)]);
      await expect(
        controller.createPayout(req(), payoutDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
        status: 409,
      });
      expectDeniedBeforeEffect(db, fixture);
    },
  );

  it('a payout decision revoked between request and approval is never dispatched, even with collection current', async () => {
    const { db, fixture, controller, service } = setup([decisionRow('PAYOUT')]);
    const view = await controller.createPayout(req(), payoutDto());
    db.provider_operation_decisions.rows[0].revoked_at = new Date(
      Date.now() - 1000,
    );
    db.provider_operation_decisions.rows.push(
      decisionRow('COLLECTION'),
      decisionRow('REFUND'),
    );
    await service
      .approvePayout(approver, view.id, { intent_id: uuid() })
      .catch(() => undefined);
    expect(fixture.dispatchCount('PAYOUT')).toBe(0);
    expect(db.payouts.rows.every((r) => r.status !== 'SUCCEEDED')).toBe(true);
  });

  describe('pure verdict', () => {
    it('collection and refund facts with identical fields never admit PAYOUT', () => {
      expect(
        admitProviderOperation(
          pureRequest(),
          [facts('COLLECTION'), facts('REFUND')],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'operation_not_admitted' });
    });

    it('a delayed payout effect is admitted only under the SAME payout decision', () => {
      const original = facts('PAYOUT', { id: 'dec-payout-1' });
      const reissued = facts('PAYOUT', { id: 'dec-payout-2' });
      expect(
        revalidateBeforeDelayedEffect(
          pureRequest(),
          'dec-payout-1',
          [original],
          NOW,
        ),
      ).toEqual({
        outcome: 'allow',
        decisionId: 'dec-payout-1',
      });
      expect(
        revalidateBeforeDelayedEffect(
          pureRequest(),
          'dec-payout-1',
          [reissued],
          NOW,
        ),
      ).toEqual({
        outcome: 'deny',
        reason: 'authority_stale',
      });
      expect(
        revalidateBeforeDelayedEffect(
          pureRequest(),
          'dec-payout-1',
          [facts('COLLECTION')],
          NOW,
        ),
      ).toEqual({ outcome: 'deny', reason: 'operation_not_admitted' });
    });

    it('a payout request without a currency is never admitted', () => {
      expect(
        admitProviderOperation(
          pureRequest({ currency: null }),
          [facts('PAYOUT')],
          NOW,
        ),
      ).toEqual({
        outcome: 'deny',
        reason: 'currency_mismatch',
      });
    });
  });
});
