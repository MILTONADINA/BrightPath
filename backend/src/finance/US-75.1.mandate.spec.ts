/**
 * US-75.1 Recurring mandate is its own operation (BP-BLUEPRINT-0450-MANDATE-AC-001).
 *
 * Independent test: in an isolated approved mandate fixture a valid operation
 * advances only through its declared states and keeps its original identity
 * after response loss; with only collection enabled it is denied before any
 * effect; a wrong provider, account, scope, environment, country or currency,
 * or stale/expired/revoked authority, denies it (FR-009). A standing mandate
 * can be revoked only through its own capability, after authority
 * revalidation, and never by a collection or refund approval.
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
import { ProviderMandateRevoker } from './provider-mandate-revoke.helper';
import type {
  ProviderDispatchRequest,
  ProviderDispatchResult,
} from './provider-operation-adapter';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';
import type { ProviderMandateCreateDto } from './dto/provider-money-messages-identity.dto';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_T = 'abababab-abab-4bab-8bab-abababababab';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_S = 'bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.mandate.revoke': ['finance'],
};

const actor = (
  over: Partial<ProviderOperationActor> = {},
): ProviderOperationActor => ({
  tenantId: T,
  userId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
  ...over,
});
const APPROVER = actor();

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `fdfdfdfd-fdfd-4dfd-8dfd-${seq.toString(16).padStart(12, 'f')}`;
};

class RevocableFixture extends FixtureProvider {
  readonly revokes: ProviderDispatchRequest[] = [];
  revokeMandate(
    request: ProviderDispatchRequest,
  ): Promise<ProviderDispatchResult> {
    this.revokes.push(request);
    return Promise.resolve({
      outcome: 'SUCCEEDED',
      providerRef: `fixture-revoke-${request.effectId}`,
      accountRef: request.accountRef,
      currency: request.currency,
    });
  }
}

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
  const fixture = new RevocableFixture();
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
    revoker: new ProviderMandateRevoker(prisma, fixture, GRANTS),
  };
}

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

describe('US-75.1 recurring mandate is its own operation', () => {
  it('advances through declared states and keeps one intent and one effect after response loss', async () => {
    const { db, fixture, service } = setup(['MANDATE']);
    fixture.setScript({ MANDATE: 'SUCCEEDED' });
    const dto = mandateDto();
    const first = await service.createMandate(APPROVER, dto);
    expect(first).toMatchObject({
      operation: 'MANDATE',
      state: 'SUCCEEDED',
      amount_minor: '250000',
      currency: 'KES',
    });
    const again = await service.createMandate(APPROVER, dto);
    expect(again).toMatchObject({
      id: first.id,
      effect_id: first.effect_id,
      state: 'SUCCEEDED',
    });
    expect(fixture.dispatchCount('MANDATE')).toBe(1);
    expect(db.mandates.rows).toHaveLength(1);
    expect(db.operation_effect_transitions.rows.map((r) => r.to_state)).toEqual(
      ['REQUESTED', 'AWAITING_PROVIDER', 'SUCCEEDED'],
    );
    expect(db.audit_logs.rows.map((r) => r.action)).toContain(
      'operation.intent.created',
    );
  });

  it.each<[string, MoneyOperation[]]>([
    ['only collection', ['COLLECTION']],
    ['collection and refund', ['COLLECTION', 'REFUND']],
    [
      'every sibling but mandate',
      ['COLLECTION', 'REFUND', 'PAYOUT', 'PROMPT', 'TOKENIZE'],
    ],
  ])(
    'with %s enabled the mandate is denied before any effect',
    async (_label, enabled) => {
      const { db, fixture, service } = setup(enabled);
      await expect(
        service.createMandate(APPROVER, mandateDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
      });
      expect(fixture.calls).toHaveLength(0);
      expect(db.operation_intents.rows).toHaveLength(0);
      expect(db.mandates.rows).toHaveLength(0);
    },
  );

  it.each<[string, Partial<ProviderMandateCreateDto>, string]>([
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
    ['wrong country', { country: 'UG' }, 'PROVIDER.OPERATION.NOT_ADMITTED'],
    ['wrong currency', { currency: 'UGX' }, 'PROVIDER.OPERATION.NOT_ADMITTED'],
  ])('a %s denies before effect', async (_label, change, code) => {
    const { db, fixture, service } = setup(['MANDATE']);
    await expect(
      service.createMandate(APPROVER, mandateDto(change)),
    ).rejects.toMatchObject({ code });
    expect(fixture.calls).toHaveLength(0);
    expect(db.operation_intents.rows).toHaveLength(0);
  });

  it('another tenant cannot use this tenant decision', async () => {
    const { fixture, service } = setup(['MANDATE']);
    await expect(
      service.createMandate(actor({ tenantId: OTHER_T }), mandateDto()),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
    expect(fixture.calls).toHaveLength(0);
  });

  it('a caller scoped to another school is refused before any read of decisions', async () => {
    const { fixture, service } = setup(['MANDATE']);
    const elsewhere = actor({
      roleRows: [{ role: 'finance', organization_id: OTHER_S }],
      scope: { tenantWide: false, organizationIds: [OTHER_S] },
    });
    await expect(
      service.createMandate(elsewhere, mandateDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fixture.calls).toHaveLength(0);
  });

  it.each<[string, Record<string, Date>]>([
    ['expired', { valid_to: new Date('2020-01-01T00:00:00Z') }],
    ['not yet valid', { valid_from: new Date('2098-01-01T00:00:00Z') }],
    ['revoked', { revoked_at: new Date('2026-01-02T00:00:00Z') }],
  ])(
    '%s authority denies with AUTHORITY_STALE before effect',
    async (_label, over) => {
      const { db, fixture, service } = setup(['MANDATE'], over);
      await expect(
        service.createMandate(APPROVER, mandateDto()),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
      });
      expect(fixture.calls).toHaveLength(0);
      expect(db.operation_intents.rows).toHaveLength(0);
    },
  );

  it('a standing mandate is revoked through its own operation path, once', async () => {
    const { db, fixture, service, revoker } = setup(['MANDATE']);
    fixture.setScript({ MANDATE: 'SUCCEEDED' });
    const mandate = await service.createMandate(APPROVER, mandateDto());
    const revoked = await revoker.revoke(APPROVER, mandate.id, {
      intent_id: uuid(),
    });
    expect(revoked).toMatchObject({
      id: mandate.id,
      effect_id: mandate.effect_id,
      state: 'REVOKED',
    });
    await revoker.revoke(APPROVER, mandate.id, { intent_id: uuid() });
    expect(fixture.revokes).toHaveLength(1);
    expect(db.mandates.rows[0].status).toBe('REVOKED');
    expect(
      db.audit_logs.rows.filter((r) => r.action === 'mandate.revoked'),
    ).toHaveLength(1);
  });

  it.each<[string, Record<string, Date>]>([
    ['revoked', { revoked_at: new Date('2026-01-02T00:00:00Z') }],
    ['expired', { valid_to: new Date('2026-01-02T00:00:00Z') }],
  ])(
    'a %s decision stops new mandates, never the stopping of a live one',
    async (_label, over) => {
      const { db, fixture, service, revoker } = setup(['MANDATE']);
      fixture.setScript({ MANDATE: 'SUCCEEDED' });
      const mandate = await service.createMandate(APPROVER, mandateDto());
      Object.assign(db.provider_operation_decisions.rows[0], over);
      await expect(
        service.createMandate(APPROVER, mandateDto()),
      ).rejects.toMatchObject({ code: 'PROVIDER.AUTHORITY.STALE' });
      await expect(
        revoker.revoke(APPROVER, mandate.id, { intent_id: uuid() }),
      ).resolves.toMatchObject({ state: 'REVOKED' });
      expect(fixture.revokes).toHaveLength(1);
      expect(db.mandates.rows[0].status).toBe('REVOKED');
    },
  );
});
