/**
 * FR-004 (BP-BLUEPRINT-0450-PAYOUT-001): a valid payout advances only through
 * declared states, preserves identity after response loss and denies before
 * effect when only collection is enabled; re-sending the same payout request
 * (same intent_id) returns the original payout and never creates a second one,
 * while a changed effect-defining input under that intent_id is 409
 * PROVIDER.INTENT.CONFLICT (FR-012).
 *
 * Drives the real service through the FixtureProvider and the fake prisma.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import { FixtureProvider } from '../common/fixtures/provider-operation-fixture-provider';
// FR-014: this row is not about entitlement, so it binds approving entitlement ports.
import { approvingFixtureEntitlements } from '../common/fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from '../common/fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type OperationState,
  canTransition,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const GRANTS: ProviderOperationGrantTable = {
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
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
  return `fbfbfbfb-fbfb-4bfb-8bfb-${seq.toString(16).padStart(12, 'f')}`;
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
    currency: 'KES',
    evidence_digest: 'fixture',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2099-01-01T00:00:00Z'),
    revoked_at: null,
  });
}

function setup(enabled: MoneyOperation[]) {
  const db = createProviderOperationFakePrisma();
  for (const op of enabled) seedDecision(db, op);
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${v.length}`,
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

const payoutDto = (intent_id = uuid()) => ({
  intent_id,
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  amount_minor: '50000',
  currency: 'KES',
  recipient_ref: 'rcpt-1',
});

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
    expect(row.from_state ?? null).toBe(previous);
    if (previous !== null)
      expect(canTransition('PAYOUT', previous, to)).toBe(true);
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

describe('FR-004 (BP-BLUEPRINT-0450-PAYOUT-001) payout intent replay', () => {
  it('the same intent_id returns the original payout with no second payout or effect', async () => {
    const { db, fixture, service } = setup(['PAYOUT']);
    fixture.setScript({ PAYOUT: 'SUCCEEDED' });
    const dto = payoutDto();
    const requested = await service.createPayout(PREPARER, dto);
    expect(requested.state).toBe('REQUESTED');
    expect(fixture.calls).toHaveLength(0); // a payout waits for a separate approver

    for (let i = 0; i < 25; i += 1) {
      const again = await service.createPayout(PREPARER, dto);
      expect(again.id).toBe(requested.id);
      expect(again.effect_id).toBe(requested.effect_id);
    }
    const approved = await service.approvePayout(APPROVER, requested.id, {
      intent_id: uuid(),
    });
    expect(approved.state).toBe('SUCCEEDED');

    // Response lost after approval: both the create and the approval replay.
    const replayCreate = await service.createPayout(PREPARER, dto);
    expect(replayCreate).toMatchObject({
      id: requested.id,
      effect_id: requested.effect_id,
      state: 'SUCCEEDED',
    });
    await service.approvePayout(APPROVER, requested.id, { intent_id: uuid() });

    expect(fixture.dispatchCount('PAYOUT')).toBe(1);
    expect(db.operation_intents.rows).toHaveLength(1);
    expect(db.operation_effects.rows).toHaveLength(1);
    expect(db.payouts.rows).toHaveLength(1);
    expect(db.payouts.rows[0]).toMatchObject({
      tenant_id: T,
      organization_id: S,
      amount_minor: 50000n,
      currency: 'KES',
      recipient_ref: 'rcpt-1',
      status: 'SUCCEEDED',
    });
    expect(path(db, requested.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'SUCCEEDED',
    ]);
  });

  it('a lost provider response stays INDETERMINATE, is never resent and reconciles by query', async () => {
    const { db, fixture, service, reads } = setup(['PAYOUT']);
    fixture.setScript({ PAYOUT: 'TIMEOUT_AFTER_SEND' });
    const requested = await service.createPayout(PREPARER, payoutDto());
    const sent = await service.approvePayout(APPROVER, requested.id, {
      intent_id: uuid(),
    });
    expect(sent.state).toBe('INDETERMINATE');
    await service.approvePayout(APPROVER, requested.id, { intent_id: uuid() });
    expect(fixture.dispatchCount('PAYOUT')).toBe(1);

    fixture.setQueryOutcome('SUCCEEDED');
    const reconciled = await reads.reconcile(APPROVER, requested.id);
    expect(reconciled).toMatchObject({
      id: requested.id,
      effect_id: requested.effect_id,
      state: 'SUCCEEDED',
    });
    expect(fixture.dispatchCount('PAYOUT')).toBe(1);
    expect(path(db, requested.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
    ]);
  });

  it.each([
    ['amount', { amount_minor: '50001' }],
    ['currency', { currency: 'UGX' }],
    ['recipient', { recipient_ref: 'rcpt-2' }],
    ['account', { account_ref: 'acct-2' }],
  ])(
    'a changed %s under the same intent_id is INTENT_CONFLICT, not a replay',
    async (_label, change) => {
      const { db, fixture, service } = setup(['PAYOUT']);
      const dto = payoutDto();
      await service.createPayout(PREPARER, dto);
      await expect(
        service.createPayout(PREPARER, { ...dto, ...change }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.INTENT.CONFLICT',
      });
      expect(db.operation_intents.rows).toHaveLength(1);
      expect(db.payouts.rows).toHaveLength(1);
      expect(fixture.calls).toHaveLength(0);
    },
  );

  it('with only collection enabled the payout is denied before any effect', async () => {
    const { db, fixture, service } = setup(['COLLECTION', 'REFUND']);
    await expect(
      service.createPayout(PREPARER, payoutDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(fixture.calls).toHaveLength(0);
    expect(db.operation_intents.rows).toHaveLength(0);
    expect(db.operation_effects.rows).toHaveLength(0);
    expect(db.payouts.rows).toHaveLength(0);
    expect(db.audit_logs.rows.map((r) => r.action)).toEqual([
      'operation.admission.denied',
    ]);
  });
});
