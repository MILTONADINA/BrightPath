/**
 * FR-002 (BP-BLUEPRINT-0450-MANDATE-001): in an isolated approved fixture a
 * valid mandate progresses only through its declared states, a lost response
 * preserves the original intent and effect identity (no second mandate), and
 * with only collection enabled it denies before effect. Also covers the one
 * transition out of SUCCEEDED the MANDATE machine declares: revocation.
 *
 * Drives the real service, revoker and read service through the FixtureProvider
 * and the in-memory fake prisma; no network, no real provider (FR-010).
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
import {
  type MoneyOperation,
  type OperationState,
  OPERATION_STATE_MACHINES,
  canTransition,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderOperationsReadService } from './provider-operations-read.service';
import { ProviderMandateRevoker } from './provider-mandate-revoke.helper';
import type {
  ProviderDispatchRequest,
  ProviderDispatchResult,
} from './provider-operation-adapter';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_T = 'abababab-abab-4bab-8bab-abababababab';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_S = 'bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const ALL_GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.mandate.revoke': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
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
const REVOKER = actor('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `fafafafa-fafa-4afa-8afa-${seq.toString(16).padStart(12, 'f')}`;
};

/** FixtureProvider plus the optional revoke seam; records every revoke. */
class RevocableFixture extends FixtureProvider {
  readonly revokes: ProviderDispatchRequest[] = [];
  revokeOutcome: ProviderDispatchResult['outcome'] = 'SUCCEEDED';

  revokeMandate(
    request: ProviderDispatchRequest,
  ): Promise<ProviderDispatchResult> {
    this.revokes.push(request);
    return Promise.resolve({
      outcome: this.revokeOutcome,
      providerRef: `fixture-revoke-${request.effectId}`,
      accountRef: request.accountRef,
      currency: request.currency,
    });
  }
}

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

function setup(enabled: MoneyOperation[], grants = ALL_GRANTS) {
  const db = createProviderOperationFakePrisma();
  for (const op of enabled) seedDecision(db, op);
  const fixture = new RevocableFixture();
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
      grants,
      approvingFixtureEntitlements(),
    ),
    reads: new ProviderOperationsReadService(
      prisma,
      encryption,
      fixture,
      grants,
    ),
    revoker: new ProviderMandateRevoker(prisma, fixture, grants),
  };
}

const mandateDto = (intent_id = uuid()) => ({
  intent_id,
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
  amount_minor: '250000',
  currency: 'KES',
  payer_id: PAYER,
});

const DECLARED: readonly OperationState[] = Object.keys(
  OPERATION_STATE_MACHINES.MANDATE,
) as OperationState[];

/** Every recorded transition is declared and chains from the previous state. */
function expectDeclaredPath(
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
      expect(canTransition('MANDATE', previous, to)).toBe(true);
    expect(row).toMatchObject({ tenant_id: T, organization_id: S });
    previous = to;
  }
  return rows.map((r) => r.to_state as OperationState);
}

describe('FR-002 (BP-BLUEPRINT-0450-MANDATE-001) mandate state machine', () => {
  it('advances only through declared states: REQUESTED -> AWAITING_PROVIDER -> SUCCEEDED', async () => {
    const { db, fixture, service } = setup(['MANDATE']);
    fixture.setScript({ MANDATE: 'SUCCEEDED' });
    const view = await service.createMandate(PREPARER, mandateDto());
    expect(view.state).toBe('SUCCEEDED');
    expect(expectDeclaredPath(db, view.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'SUCCEEDED',
    ]);
    expect(db.mandates.rows).toHaveLength(1);
    expect(db.mandates.rows[0]).toMatchObject({
      tenant_id: T,
      organization_id: S,
      amount_minor: 250000n,
      currency: 'KES',
      status: 'SUCCEEDED',
    });
  });

  it('the declared machine forbids skipping the provider or leaving a terminal failure', () => {
    expect(canTransition('MANDATE', 'REQUESTED', 'SUCCEEDED')).toBe(false);
    expect(canTransition('MANDATE', 'FAILED', 'SUCCEEDED')).toBe(false);
    expect(canTransition('MANDATE', 'REVOKED', 'SUCCEEDED')).toBe(false);
    expect(canTransition('MANDATE', 'INDETERMINATE', 'REVOKED')).toBe(false);
    expect(canTransition('MANDATE', 'SUCCEEDED', 'REVOKED')).toBe(true);
  });

  it('a lost response keeps one intent and one effect; retries never send a second mandate', async () => {
    const { db, fixture, service, reads } = setup(['MANDATE']);
    fixture.setScript({ MANDATE: 'TIMEOUT_AFTER_SEND' });
    const dto = mandateDto();
    const first = await service.createMandate(PREPARER, dto);
    expect(first.state).toBe('INDETERMINATE');
    for (let i = 0; i < 25; i += 1) {
      const again = await service.createMandate(PREPARER, dto);
      expect(again.id).toBe(first.id);
      expect(again.effect_id).toBe(first.effect_id);
      expect(again.state).toBe('INDETERMINATE');
    }
    expect(fixture.dispatchCount('MANDATE')).toBe(1);
    expect(db.operation_intents.rows).toHaveLength(1);
    expect(db.operation_effects.rows).toHaveLength(1);
    expect(db.mandates.rows).toHaveLength(1);

    // The unknown closes by provider QUERY, never by resend.
    fixture.setQueryOutcome('SUCCEEDED');
    const reconciled = await reads.reconcile(PREPARER, first.id);
    expect(reconciled.state).toBe('SUCCEEDED');
    expect(reconciled.effect_id).toBe(first.effect_id);
    expect(fixture.dispatchCount('MANDATE')).toBe(1);
    expect(expectDeclaredPath(db, first.effect_id as string)).toEqual([
      'REQUESTED',
      'AWAITING_PROVIDER',
      'INDETERMINATE',
      'SUCCEEDED',
    ]);
  });

  it('with only collection (and refund) enabled the mandate is denied before any effect', async () => {
    const { db, fixture, service } = setup(['COLLECTION', 'REFUND']);
    await expect(
      service.createMandate(PREPARER, mandateDto()),
    ).rejects.toMatchObject({
      code: 'PROVIDER.OPERATION.NOT_ADMITTED',
    });
    expect(fixture.calls).toHaveLength(0);
    expect(db.operation_intents.rows).toHaveLength(0);
    expect(db.operation_effects.rows).toHaveLength(0);
    expect(db.mandates.rows).toHaveLength(0);
    expect(db.audit_logs.rows.map((r) => r.action)).toEqual([
      'operation.admission.denied',
    ]);
  });

  describe('revocation (SUCCEEDED -> REVOKED)', () => {
    async function succeededMandate(
      enabled: MoneyOperation[] = ['MANDATE'],
      grants = ALL_GRANTS,
    ) {
      const ctx = setup(enabled, grants);
      ctx.fixture.setScript({ MANDATE: 'SUCCEEDED' });
      const mandate = await ctx.service.createMandate(PREPARER, mandateDto());
      expect(mandate.state).toBe('SUCCEEDED');
      return { ...ctx, mandate };
    }

    it('revokes once at the provider, appends one transition and audits mandate.revoked', async () => {
      const { db, fixture, revoker, mandate } = await succeededMandate();
      const revokeIntent = uuid();
      const view = await revoker.revoke(REVOKER, mandate.id, {
        intent_id: revokeIntent,
      });
      expect(view.state).toBe('REVOKED');
      expect(view.id).toBe(mandate.id);
      expect(view.effect_id).toBe(mandate.effect_id);
      expect(fixture.revokes).toHaveLength(1);
      expect(fixture.revokes[0]).toMatchObject({
        operation: 'MANDATE',
        effectId: mandate.effect_id,
      });
      expect(expectDeclaredPath(db, mandate.effect_id as string)).toEqual([
        'REQUESTED',
        'AWAITING_PROVIDER',
        'SUCCEEDED',
        'REVOKED',
      ]);
      expect(db.mandates.rows[0].status).toBe('REVOKED');
      const revoked = db.audit_logs.rows.filter(
        (r) => r.action === 'mandate.revoked',
      );
      expect(revoked).toHaveLength(1);
      expect(revoked[0]).toMatchObject({
        tenant_id: T,
        school_id: S,
        user_id: REVOKER.userId,
        resource_id: mandate.id,
        status: 'REVOKED',
      });
      expect(revoked[0].changes).toMatchObject({
        operation: 'MANDATE',
        revoke_intent_id: revokeIntent,
      });

      // Replays (same or new revoke intent) return REVOKED with no second effect.
      await revoker.revoke(REVOKER, mandate.id, { intent_id: revokeIntent });
      await revoker.revoke(REVOKER, mandate.id, { intent_id: uuid() });
      expect(fixture.revokes).toHaveLength(1);
      expect(db.operation_effect_transitions.rows).toHaveLength(4);
      expect(fixture.dispatchCount('MANDATE')).toBe(1);
    });

    it('another tenant, another school or a non-mandate id answers 404 before any effect', async () => {
      const { fixture, revoker, mandate } = await succeededMandate();
      await expect(
        revoker.revoke(
          actor(REVOKER.userId, { tenantId: OTHER_T }),
          mandate.id,
          { intent_id: uuid() },
        ),
      ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_FOUND' });
      await expect(
        revoker.revoke(
          actor(REVOKER.userId, {
            roleRows: [{ role: 'finance', organization_id: OTHER_S }],
            scope: { tenantWide: false, organizationIds: [OTHER_S] },
          }),
          mandate.id,
          { intent_id: uuid() },
        ),
      ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_FOUND' });
      await expect(
        revoker.revoke(REVOKER, uuid(), { intent_id: uuid() }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_FOUND',
      });
      expect(fixture.revokes).toHaveLength(0);
    });

    it('a payout id is not a mandate and answers 404', async () => {
      const ctx = setup(['PAYOUT'], {
        ...ALL_GRANTS,
        'finance.payout.create': ['finance'],
      });
      const payout = await ctx.service.createPayout(PREPARER, {
        ...mandateDto(),
        amount_minor: '1000',
        recipient_ref: 'rcpt-1',
      });
      await expect(
        ctx.revoker.revoke(REVOKER, payout.id, { intent_id: uuid() }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_FOUND',
      });
      expect(ctx.fixture.revokes).toHaveLength(0);
    });

    it('is deny-by-default: without finance.mandate.revoke nothing is sent', async () => {
      const { fixture, revoker, mandate, db } = await succeededMandate(
        ['MANDATE'],
        {
          ...ALL_GRANTS,
          'finance.mandate.revoke': [],
        },
      );
      await expect(
        revoker.revoke(REVOKER, mandate.id, { intent_id: uuid() }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(fixture.revokes).toHaveLength(0);
      expect(db.mandates.rows[0].status).toBe('SUCCEEDED');
    });

    it('a mandate that has not succeeded cannot be revoked (canTransition)', async () => {
      const ctx = setup(['MANDATE']);
      ctx.fixture.setScript({ MANDATE: 'TIMEOUT_AFTER_SEND' });
      const pending = await ctx.service.createMandate(PREPARER, mandateDto());
      expect(pending.state).toBe('INDETERMINATE');
      await expect(
        ctx.revoker.revoke(REVOKER, pending.id, { intent_id: uuid() }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.STATE_INVALID',
      });
      expect(ctx.fixture.revokes).toHaveLength(0);
    });

    it('revalidates authority before the delayed revoke effect: stale authority denies before effect', async () => {
      const { db, fixture, revoker, mandate } = await succeededMandate();
      db.provider_operation_decisions.rows[0].revoked_at = new Date(
        '2026-01-02T00:00:00Z',
      );
      await expect(
        revoker.revoke(REVOKER, mandate.id, { intent_id: uuid() }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
      });
      expect(fixture.revokes).toHaveLength(0);
      expect(db.mandates.rows[0].status).toBe('SUCCEEDED');
      expect(
        db.audit_logs.rows.some(
          (r) => r.action === 'operation.admission.denied',
        ),
      ).toBe(true);
    });

    it('an unconfirmed provider revoke never records REVOKED', async () => {
      const { db, fixture, revoker, mandate } = await succeededMandate();
      fixture.revokeOutcome = 'TIMEOUT_AFTER_SEND';
      await expect(
        revoker.revoke(REVOKER, mandate.id, { intent_id: uuid() }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.REVOKE.UNCONFIRMED',
      });
      expect(db.mandates.rows[0].status).toBe('SUCCEEDED');
      expect(db.operation_effect_transitions.rows).toHaveLength(3);
      const audit = db.audit_logs.rows.filter(
        (r) => r.action === 'mandate.revoked',
      );
      expect(audit.map((r) => r.status)).toEqual(['NOT_CONFIRMED']);
    });

    it('an adapter without a revoke seam (no live provider) leaves the mandate active', async () => {
      const db = createProviderOperationFakePrisma();
      seedDecision(db, 'MANDATE');
      const plain = new FixtureProvider({ MANDATE: 'SUCCEEDED' });
      const encryption = {
        encrypt: (v: string) => v,
      } as unknown as EncryptionService;
      const prisma = db as unknown as PrismaService;
      const service = new ProviderMoneyMessagesIdentityService(
        prisma,
        encryption,
        plain,
        ALL_GRANTS,
        approvingFixtureEntitlements(),
      );
      const revoker = new ProviderMandateRevoker(prisma, plain, ALL_GRANTS);
      const mandate = await service.createMandate(PREPARER, mandateDto());
      await expect(
        revoker.revoke(REVOKER, mandate.id, { intent_id: uuid() }),
      ).rejects.toMatchObject({
        code: 'PROVIDER.REVOKE.UNCONFIRMED',
      });
      expect(db.mandates.rows[0].status).toBe('SUCCEEDED');
    });
  });
});
