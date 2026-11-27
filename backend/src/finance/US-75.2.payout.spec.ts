/**
 * US-75.2 Payout is its own operation (BP-BLUEPRINT-0450-PAYOUT-AC-001).
 *
 * Independent test: in an isolated payout fixture a valid exact operation
 * progresses through declared states and keeps identity after response loss;
 * with only collection enabled it denies before effect; wrong provider,
 * account or scope and stale authority deny. A payout is prepared by one actor
 * and dispatched only by a different approver, and authority is re-derived at
 * that delayed effect (FR-014).
 */
import { ForbiddenException } from '@nestjs/common';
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
import type { MoneyOperation } from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';
import type { ProviderPayoutCreateDto } from './dto/provider-money-messages-identity.dto';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_T = 'abababab-abab-4bab-8bab-abababababab';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_S = 'bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc';

const GRANTS: ProviderOperationGrantTable = {
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
};

const actor = (
  userId: string,
  over: Partial<ProviderOperationActor> = {},
): ProviderOperationActor => ({
  tenantId: T,
  userId,
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
  ...over,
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
  over: Record<string, unknown> = {},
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
    ...over,
  });
}

function setup(
  enabled: MoneyOperation[],
  decisionOver: Record<string, unknown> = {},
) {
  const db = createProviderOperationFakePrisma();
  for (const op of enabled) seedDecision(db, op, decisionOver);
  const fixture = new FixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${v.length}`,
  } as unknown as EncryptionService;
  return {
    db,
    fixture,
    service: new ProviderMoneyMessagesIdentityService(
      db as unknown as PrismaService,
      encryption,
      fixture,
      GRANTS,
      approvingFixtureEntitlements(),
    ),
  };
}

const payoutDto = (
  over: Partial<ProviderPayoutCreateDto> = {},
): ProviderPayoutCreateDto => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  amount_minor: '50000',
  currency: 'KES',
  recipient_ref: 'rcpt-1',
  ...over,
});

describe('US-75.2 payout is its own operation', () => {
  it('progresses through declared states with a separate approver and keeps identity', async () => {
    const { db, fixture, service } = setup(['PAYOUT']);
    fixture.setScript({ PAYOUT: 'SUCCEEDED' });
    const dto = payoutDto();
    const requested = await service.createPayout(PREPARER, dto);
    expect(requested).toMatchObject({
      operation: 'PAYOUT',
      state: 'REQUESTED',
      amount_minor: '50000',
    });
    expect(fixture.calls).toHaveLength(0);

    await expect(
      service.approvePayout(PREPARER, requested.id, { intent_id: uuid() }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fixture.calls).toHaveLength(0);

    const approved = await service.approvePayout(APPROVER, requested.id, {
      intent_id: uuid(),
    });
    expect(approved).toMatchObject({
      id: requested.id,
      effect_id: requested.effect_id,
      state: 'SUCCEEDED',
    });
    expect((await service.createPayout(PREPARER, dto)).id).toBe(requested.id);
    expect(fixture.dispatchCount('PAYOUT')).toBe(1);
    expect(db.payouts.rows).toHaveLength(1);
    expect(db.operation_effect_transitions.rows.map((r) => r.to_state)).toEqual(
      ['REQUESTED', 'AWAITING_PROVIDER', 'SUCCEEDED'],
    );
    const approvals = db.audit_logs.rows.filter(
      (r) => r.action === 'payout.approved',
    );
    expect(approvals).toHaveLength(1);
    expect(approvals[0]).toMatchObject({
      user_id: APPROVER.userId,
      tenant_id: T,
      school_id: S,
    });
  });

  it.each<[string, MoneyOperation[]]>([
    ['only collection', ['COLLECTION']],
    ['collection and refund', ['COLLECTION', 'REFUND']],
    [
      'every sibling but payout',
      ['COLLECTION', 'REFUND', 'MANDATE', 'PROMPT', 'TOKENIZE'],
    ],
  ])(
    'with %s enabled the payout denies before effect',
    async (_label, enabled) => {
      const { db, fixture, service } = setup(enabled);
      await expect(
        service.createPayout(PREPARER, payoutDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      });
      expect(fixture.calls).toHaveLength(0);
      expect(db.operation_intents.rows).toHaveLength(0);
      expect(db.payouts.rows).toHaveLength(0);
    },
  );

  it.each<[string, Partial<ProviderPayoutCreateDto>, string]>([
    ['wrong provider', { provider: 'other' }, 'PROVIDER.ACCOUNT.MISMATCH'],
    ['wrong account', { account_ref: 'acct-9' }, 'PROVIDER.ACCOUNT.MISMATCH'],
    [
      'wrong school scope',
      { organization_id: OTHER_S },
      'PROVIDER.OPERATION.NOT_ADMITTED',
    ],
    [
      'wrong environment',
      { environment: 'LIVE' },
      'PROVIDER.OPERATION.NOT_ADMITTED',
    ],
    ['wrong country', { country: 'TZ' }, 'PROVIDER.OPERATION.NOT_ADMITTED'],
    ['wrong currency', { currency: 'USD' }, 'PROVIDER.OPERATION.NOT_ADMITTED'],
  ])('a %s denies before effect', async (_label, change, code) => {
    const { db, fixture, service } = setup(['PAYOUT']);
    await expect(
      service.createPayout(PREPARER, payoutDto(change)),
    ).rejects.toMatchObject({ code });
    expect(fixture.calls).toHaveLength(0);
    expect(db.operation_intents.rows).toHaveLength(0);
  });

  it('another tenant cannot use this tenant payout decision', async () => {
    const { fixture, service } = setup(['PAYOUT']);
    await expect(
      service.createPayout(
        actor(PREPARER.userId, { tenantId: OTHER_T }),
        payoutDto(),
      ),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(fixture.calls).toHaveLength(0);
  });

  it('an approver of another tenant sees the payout as absent (404)', async () => {
    const { fixture, service } = setup(['PAYOUT']);
    const requested = await service.createPayout(PREPARER, payoutDto());
    await expect(
      service.approvePayout(
        actor(APPROVER.userId, { tenantId: OTHER_T }),
        requested.id,
        { intent_id: uuid() },
      ),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_FOUND' });
    expect(fixture.calls).toHaveLength(0);
  });

  it('expired authority denies the create with AUTHORITY_STALE', async () => {
    const { fixture, service } = setup(['PAYOUT'], {
      valid_to: new Date('2020-01-01T00:00:00Z'),
    });
    await expect(
      service.createPayout(PREPARER, payoutDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.AUTHORITY.STALE',
    });
    expect(fixture.calls).toHaveLength(0);
  });

  it('authority revoked between preparation and approval denies the delayed effect', async () => {
    const { db, fixture, service } = setup(['PAYOUT']);
    const requested = await service.createPayout(PREPARER, payoutDto());
    db.provider_operation_decisions.rows[0].revoked_at = new Date(
      '2026-01-02T00:00:00Z',
    );
    await expect(
      service.approvePayout(APPROVER, requested.id, { intent_id: uuid() }),
    ).rejects.toMatchObject({ code: 'PROVIDER.AUTHORITY.STALE' });
    expect(fixture.calls).toHaveLength(0);
    expect(db.payouts.rows[0].status).toBe('FAILED');
  });

  it('a re-issued decision is a new approval: the old intent is not dispatched under it', async () => {
    const { db, fixture, service } = setup(['PAYOUT']);
    const requested = await service.createPayout(PREPARER, payoutDto());
    db.provider_operation_decisions.rows[0].revoked_at = new Date(
      '2026-01-02T00:00:00Z',
    );
    seedDecision(db, 'PAYOUT');
    await expect(
      service.approvePayout(APPROVER, requested.id, { intent_id: uuid() }),
    ).rejects.toMatchObject({ code: 'PROVIDER.AUTHORITY.STALE' });
    expect(fixture.calls).toHaveLength(0);
  });
});
