/**
 * FR-014 (BP-BLUEPRINT-0450-MANDATE-001, INV-AUTHZ-008): money-bearing
 * provider effects MUST reserve an authoritative entitlement before dispatch
 * and MUST revalidate current authority before every delayed effect.
 *
 * Proven against the isolated FixtureProvider and the in-memory fake Prisma:
 * - the reservation (under the tenant finance lock) exists before the adapter
 *   is called;
 * - insufficient, non-payable, wrong-currency, other-school or non-invoice
 *   headroom denies with zero fixture provider calls;
 * - a payout with the production default reserver denies before effect;
 * - a lapsed standing mandate is never debited and enters revocation;
 * - authority revoked between create and delayed dispatch denies.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import {
  FixtureMandateEntitlementChecker,
  FixturePayoutEntitlementReserver,
  RevocableFixtureProvider,
} from '../common/fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from '../common/fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import type { MoneyOperation } from '../common/graph-provider-money-messages-identity-policy-helper';
import { submitProviderOperation } from './provider-operation-submit.helper';
import {
  type DispatchDeps,
  type ProviderEntitlementPorts,
  dispatchOnce,
} from './provider-operation-dispatch.helper';
import { ProviderMandateRevoker } from './provider-mandate-revoke.helper';
import { ProviderMandateLapseGuard } from './provider-mandate-lapse.helper';
import type {
  ProviderOperationActor,
  ProviderOperationCommand,
} from './provider-money-messages-identity.helper';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_S = 'bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PAYER_2 = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';
const INVOICE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const NOW = new Date('2026-11-12T08:00:00Z');

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.revoke': ['finance'],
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
  return `f14f14f1-4f14-4f14-8f14-${seq.toString(16).padStart(12, '0')}`;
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

function seedInvoice(
  db: ProviderOperationFakePrisma,
  over: Record<string, unknown> = {},
): void {
  db.invoices.rows.push({
    id: INVOICE,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal('100.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
    ...over,
  });
}

function setup(
  enabled: MoneyOperation[],
  entitlements?: ProviderEntitlementPorts,
) {
  const db = createProviderOperationFakePrisma();
  for (const op of enabled) seedDecision(db, op);
  const fixture = new RevocableFixtureProvider();
  const encryption = {
    encrypt: (v: string) => `ciphertext:${v.length}`,
  } as unknown as EncryptionService;
  const prisma = db as unknown as PrismaService;
  const deps: DispatchDeps = {
    prisma,
    adapter: fixture,
    encryption,
    entitlements,
  };
  return { db, fixture, prisma, deps };
}

const command = (
  over: Partial<ProviderOperationCommand>,
): ProviderOperationCommand => ({
  operation: 'PROMPT',
  intentId: uuid(),
  organizationId: S,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  amountMinor: '6000',
  currency: 'KES',
  payerId: PAYER,
  recipientRef: null,
  obligationRef: INVOICE,
  ...over,
});

async function submitAndDispatch(
  h: ReturnType<typeof setup>,
  over: Partial<ProviderOperationCommand>,
) {
  const { intent, effect } = await submitProviderOperation(
    h.prisma,
    PREPARER,
    command(over),
    NOW,
  );
  const result = dispatchOnce(h.deps, intent, effect, PREPARER.userId, NOW);
  // Marked handled here; every test still awaits (or asserts on) `result`.
  result.catch(() => undefined);
  return { intent, effect, result };
}

const held = (db: ProviderOperationFakePrisma) =>
  db.provider_operation_reservations.rows.filter((r) => r.state === 'HELD');

const notAdmitted = (reason: string) => ({
  code: 'PROVIDER.OPERATION.NOT_ADMITTED',
  details: { reason },
});

describe('FR-014 (BP-BLUEPRINT-0450-MANDATE-001) reserve entitlement before dispatch and revalidate before delayed effects', () => {
  describe('invoice-backed PROMPT reservation', () => {
    it('reserves the exact amount under the tenant finance lock before the adapter is called', async () => {
      const h = setup(['PROMPT']);
      seedInvoice(h.db);
      const atDispatch: Array<{ held: number; locked: boolean }> = [];
      h.fixture.observeDispatch(() =>
        atDispatch.push({
          held: held(h.db).length,
          locked: h.db.rawStatements.some((sql) =>
            sql.includes('pg_advisory_xact_lock'),
          ),
        }),
      );
      const { intent, result } = await submitAndDispatch(h, {});
      await result;
      expect(atDispatch).toEqual([{ held: 1, locked: true }]);
      expect(h.fixture.dispatchCount('PROMPT')).toBe(1);
      const [row] = held(h.db);
      expect(row).toMatchObject({
        tenant_id: T,
        organization_id: S,
        intent_ref: intent.id,
        obligation_kind: 'INVOICE',
        obligation_ref: INVOICE,
        amount_minor: 6000n,
        currency: 'KES',
      });
    });

    it('a second concurrent intent cannot reserve the same headroom; zero extra provider calls', async () => {
      const h = setup(['PROMPT']);
      seedInvoice(h.db);
      await (
        await submitAndDispatch(h, {})
      ).result; // 60.00 of 100.00 held (ACCEPTED, pending)
      const second = await submitAndDispatch(h, {
        payerId: PAYER_2,
        amountMinor: '5000',
      });
      await expect(second.result).rejects.toMatchObject(
        notAdmitted('obligation_headroom_insufficient'),
      );
      expect(h.fixture.dispatchCount('PROMPT')).toBe(1);
      expect(held(h.db)).toHaveLength(1);
      expect(
        h.db.operation_intents.rows.find((r) => r.id === second.intent.id)
          ?.state,
      ).toBe('FAILED');
      expect(
        h.db.audit_logs.rows.some(
          (r) =>
            r.action === 'operation.admission.denied' &&
            r.resource_id === second.intent.id &&
            r.status === 'obligation_headroom_insufficient',
        ),
      ).toBe(true);
    });

    it('the exact remaining headroom is still reservable (amount <= outstanding)', async () => {
      const h = setup(['PROMPT']);
      seedInvoice(h.db, { amount_paid: new Prisma.Decimal('40.00') });
      await (
        await submitAndDispatch(h, { amountMinor: '6000' })
      ).result;
      expect(held(h.db)).toHaveLength(1);
      expect(h.fixture.dispatchCount('PROMPT')).toBe(1);
    });

    it.each([
      [
        'insufficient outstanding',
        { amount_paid: new Prisma.Decimal('50.00') },
        'obligation_headroom_insufficient',
      ],
      ['a paid invoice', { status: 'paid' }, 'obligation_not_payable'],
      ['a draft invoice', { status: 'draft' }, 'obligation_not_payable'],
      [
        'a cancelled invoice',
        { status: 'cancelled' },
        'obligation_not_payable',
      ],
      [
        'another currency (never converted)',
        { currency: 'UGX' },
        'obligation_currency_mismatch',
      ],
      [
        'an invoice with no currency (never assumed)',
        { currency: null },
        'obligation_currency_mismatch',
      ],
      [
        'another school invoice',
        { organization_id: OTHER_S },
        'obligation_not_found',
      ],
      [
        'another tenant invoice',
        { tenant_id: 'abababab-abab-4bab-8bab-abababababab' },
        'obligation_not_found',
      ],
      [
        'a deleted invoice',
        { deleted_at: new Date('2026-10-01T00:00:00Z') },
        'obligation_not_found',
      ],
    ])(
      '%s denies before effect with zero provider calls',
      async (_label, invoiceOver, reason) => {
        const h = setup(['PROMPT']);
        seedInvoice(h.db, invoiceOver);
        const { result } = await submitAndDispatch(h, {});
        await expect(result).rejects.toMatchObject(notAdmitted(reason));
        expect(h.fixture.calls).toHaveLength(0);
        expect(held(h.db)).toHaveLength(0);
      },
    );

    it('an obligation that is not an invoice reference denies a PROMPT with zero provider calls', async () => {
      const h = setup(['PROMPT']);
      const { result } = await submitAndDispatch(h, { obligationRef: 'inv-1' });
      await expect(result).rejects.toMatchObject(
        notAdmitted('obligation_not_invoice'),
      );
      expect(h.fixture.calls).toHaveLength(0);
    });

    it('a provider-confirmed failure releases the hold so the headroom is reusable', async () => {
      const h = setup(['PROMPT']);
      seedInvoice(h.db);
      h.fixture.setScript({ PROMPT: 'FAILED' });
      await (
        await submitAndDispatch(h, { amountMinor: '10000' })
      ).result;
      expect(held(h.db)).toHaveLength(0);
      expect(h.db.provider_operation_reservations.rows[0].state).toBe(
        'RELEASED',
      );
      h.fixture.setScript({ PROMPT: 'ACCEPTED' });
      await (
        await submitAndDispatch(h, { amountMinor: '10000' })
      ).result;
      expect(held(h.db)).toHaveLength(1);
      expect(h.fixture.dispatchCount('PROMPT')).toBe(2);
    });

    it('a lost post-send response keeps the hold (indeterminate is not released)', async () => {
      const h = setup(['PROMPT']);
      seedInvoice(h.db);
      h.fixture.setScript({ PROMPT: 'TIMEOUT_AFTER_SEND' });
      await (
        await submitAndDispatch(h, {})
      ).result;
      expect(held(h.db)).toHaveLength(1);
    });
  });

  describe('PAYOUT entitlement', () => {
    it('the production default reserver denies before effect with an audit fact', async () => {
      const h = setup(['PAYOUT']); // no entitlement ports: fail-closed defaults
      const { intent, result } = await submitAndDispatch(h, {
        operation: 'PAYOUT',
        payerId: null,
        obligationRef: null,
        recipientRef: 'recipient-1',
      });
      await expect(result).rejects.toMatchObject(
        notAdmitted('payout_entitlement_unresolved'),
      );
      expect(h.fixture.calls).toHaveLength(0);
      expect(
        h.db.operation_intents.rows.find((r) => r.id === intent.id)?.state,
      ).toBe('FAILED');
      expect(h.db.payouts.rows[0].status).toBe('FAILED');
      expect(
        h.db.audit_logs.rows.some(
          (r) =>
            r.action === 'operation.admission.denied' &&
            r.status === 'payout_entitlement_unresolved',
        ),
      ).toBe(true);
    });

    it('an approving reserver records the hold before the adapter is called', async () => {
      const payout = new FixturePayoutEntitlementReserver();
      const h = setup(['PAYOUT'], {
        payout,
        mandate: new FixtureMandateEntitlementChecker(),
      });
      let heldAtDispatch = -1;
      h.fixture.observeDispatch(() => {
        heldAtDispatch = held(h.db).length;
      });
      const { intent, result } = await submitAndDispatch(h, {
        operation: 'PAYOUT',
        payerId: null,
        obligationRef: null,
        recipientRef: 'recipient-1',
      });
      await result;
      expect(heldAtDispatch).toBe(1);
      expect(payout.reserved).toEqual([intent.id]);
      expect(held(h.db)[0]).toMatchObject({
        obligation_kind: 'PAYOUT_ENTITLEMENT',
        obligation_ref: `fixture-payout-entitlement-${intent.id}`,
        amount_minor: 6000n,
        currency: 'KES',
      });
    });

    it('a denying reserver denies with zero provider calls', async () => {
      const payout = new FixturePayoutEntitlementReserver();
      payout.deny = true;
      const h = setup(['PAYOUT'], {
        payout,
        mandate: new FixtureMandateEntitlementChecker(),
      });
      const { result } = await submitAndDispatch(h, {
        operation: 'PAYOUT',
        payerId: null,
        obligationRef: null,
        recipientRef: 'recipient-1',
      });
      await expect(result).rejects.toMatchObject(
        notAdmitted('payout_entitlement_denied'),
      );
      expect(h.fixture.calls).toHaveLength(0);
    });
  });

  describe('MANDATE entitlement and lapse', () => {
    const mandate = {
      operation: 'MANDATE' as const,
      obligationRef: null,
      amountMinor: '250000',
    };

    it('the production default checker denies a mandate dispatch before effect', async () => {
      const h = setup(['MANDATE']);
      const { result } = await submitAndDispatch(h, mandate);
      await expect(result).rejects.toMatchObject(
        notAdmitted('mandate_entitlement_unresolved'),
      );
      expect(h.fixture.calls).toHaveLength(0);
    });

    it('a lapsed entitlement at dispatch denies before effect and revokes nothing (nothing standing)', async () => {
      const checker = new FixtureMandateEntitlementChecker();
      checker.status = { status: 'lapsed', lapsedAt: NOW };
      const h = setup(['MANDATE'], {
        payout: new FixturePayoutEntitlementReserver(),
        mandate: checker,
      });
      const { result } = await submitAndDispatch(h, mandate);
      await expect(result).rejects.toMatchObject(
        notAdmitted('mandate_entitlement_lapsed'),
      );
      expect(h.fixture.calls).toHaveLength(0);
      expect(h.fixture.revokes).toHaveLength(0);
    });

    it('an invoice-backed mandate reserves invoice headroom before dispatch', async () => {
      const h = setup(['MANDATE'], {
        payout: new FixturePayoutEntitlementReserver(),
        mandate: new FixtureMandateEntitlementChecker(),
      });
      seedInvoice(h.db);
      const over = { ...mandate, obligationRef: INVOICE, amountMinor: '20000' };
      await expect(
        (await submitAndDispatch(h, over)).result,
      ).rejects.toMatchObject(notAdmitted('obligation_headroom_insufficient'));
      expect(h.fixture.calls).toHaveLength(0);
      await (
        await submitAndDispatch(h, { ...over, amountMinor: '10000' })
      ).result;
      expect(held(h.db)).toHaveLength(1);
      expect(h.fixture.dispatchCount('MANDATE')).toBe(1);
    });

    async function standingMandate() {
      const checker = new FixtureMandateEntitlementChecker();
      const h = setup(['MANDATE'], {
        payout: new FixturePayoutEntitlementReserver(),
        mandate: checker,
      });
      h.fixture.setScript({ MANDATE: 'SUCCEEDED' });
      const { intent, result } = await submitAndDispatch(h, mandate);
      await result;
      const revoker = new ProviderMandateRevoker(h.prisma, h.fixture, GRANTS);
      const guard = new ProviderMandateLapseGuard(h.prisma, checker, revoker);
      return { ...h, checker, guard, mandateId: intent.id };
    }

    it('a current entitlement allows a mandate-backed effect', async () => {
      const h = await standingMandate();
      await expect(
        h.guard.assertMandateBackedEffect(T, S, h.mandateId, NOW),
      ).resolves.toEqual({
        outcome: 'allow',
        mandateId: h.mandateId,
      });
    });

    it('a lapsed entitlement is never debited and the mandate enters revocation', async () => {
      const h = await standingMandate();
      const sentBefore = h.fixture.dispatchCount();
      h.checker.status = { status: 'lapsed', lapsedAt: NOW };
      await expect(
        h.guard.assertMandateBackedEffect(T, S, h.mandateId, NOW),
      ).rejects.toMatchObject(notAdmitted('mandate_entitlement_lapsed'));
      expect(h.fixture.dispatchCount()).toBe(sentBefore); // no new debit
      expect(h.fixture.revokes).toHaveLength(1);
      expect(
        h.db.operation_intents.rows.find((r) => r.id === h.mandateId)?.state,
      ).toBe('REVOKED');
      expect(h.db.mandates.rows[0].status).toBe('REVOKED');
      const revoked = h.db.audit_logs.rows.find(
        (r) => r.action === 'mandate.revoked' && r.status === 'REVOKED',
      );
      expect(revoked?.changes).toMatchObject({ trigger: 'entitlement_lapsed' });
      // A revoked mandate backs no later debit either.
      await expect(
        h.guard.assertMandateBackedEffect(T, S, h.mandateId, NOW),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.STATE_INVALID',
      });
      expect(h.fixture.dispatchCount()).toBe(sentBefore);
    });

    it('an unconfirmed lapse revocation keeps denying every debit and never records REVOKED', async () => {
      const h = await standingMandate();
      h.fixture.revokeOutcome = 'NOT_SENT';
      h.checker.status = { status: 'lapsed', lapsedAt: NOW };
      for (let i = 0; i < 2; i += 1) {
        await expect(
          h.guard.assertMandateBackedEffect(T, S, h.mandateId, NOW),
        ).rejects.toMatchObject(notAdmitted('mandate_entitlement_lapsed'));
      }
      expect(
        h.db.operation_intents.rows.find((r) => r.id === h.mandateId)?.state,
      ).toBe('SUCCEEDED');
      expect(h.fixture.revokes).toHaveLength(2);
      expect(h.fixture.dispatchCount('MANDATE')).toBe(1);
    });

    it('an unresolved entitlement denies the debit without revoking on missing evidence', async () => {
      const h = await standingMandate();
      h.checker.status = { status: 'unresolved' };
      await expect(
        h.guard.assertMandateBackedEffect(T, S, h.mandateId, NOW),
      ).rejects.toMatchObject(notAdmitted('mandate_entitlement_unresolved'));
      expect(h.fixture.revokes).toHaveLength(0);
    });

    it('another school cannot gate (or discover) the mandate', async () => {
      const h = await standingMandate();
      await expect(
        h.guard.assertMandateBackedEffect(T, OTHER_S, h.mandateId, NOW),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_FOUND',
      });
      expect(h.fixture.revokes).toHaveLength(0);
    });
  });

  describe('revalidation before a delayed effect', () => {
    it('authority revoked between create and delayed dispatch denies, reserving nothing', async () => {
      const payout = new FixturePayoutEntitlementReserver();
      const h = setup(['PAYOUT'], {
        payout,
        mandate: new FixtureMandateEntitlementChecker(),
      });
      const { intent, effect } = await submitProviderOperation(
        h.prisma,
        PREPARER,
        command({
          operation: 'PAYOUT',
          payerId: null,
          obligationRef: null,
          recipientRef: 'recipient-1',
        }),
        NOW,
      );
      h.db.provider_operation_decisions.rows[0].revoked_at = new Date(
        '2026-11-12T07:59:00Z',
      );
      await expect(
        dispatchOnce(h.deps, intent, effect, PREPARER.userId, NOW),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
      });
      expect(h.fixture.calls).toHaveLength(0);
      expect(payout.reserved).toHaveLength(0);
      expect(h.db.provider_operation_reservations.rows).toHaveLength(0);
    });

    it('a prompt whose decision expired before dispatch denies with zero provider calls', async () => {
      const h = setup(['PROMPT']);
      seedInvoice(h.db);
      const { intent, effect } = await submitProviderOperation(
        h.prisma,
        PREPARER,
        command({}),
        NOW,
      );
      h.db.provider_operation_decisions.rows[0].valid_to = new Date(
        '2026-11-12T07:00:00Z',
      );
      await expect(
        dispatchOnce(h.deps, intent, effect, PREPARER.userId, NOW),
      ).rejects.toMatchObject({
        code: 'PROVIDER.AUTHORITY.STALE',
      });
      expect(h.fixture.calls).toHaveLength(0);
      expect(held(h.db)).toHaveLength(0);
    });
  });
});
