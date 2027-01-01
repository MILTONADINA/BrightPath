/**
 * Gate [73] part 5, INV-TENANCY-030 / feature 55 FR-004, FR-005: provider
 * callback receipts keep their event facts and admit only the duplicate-delivery
 * and reconciliation transitions; a reconciliation's outcome is set once. Runs
 * against the runner-owned PostgreSQL database carrying the whole migration
 * chain. Each allowed case is the statement the backend issues
 * (provider-callback-receipt-store.helper.ts duplicate handling,
 * provider-callback-reconciliation.service.ts reconcile). The last block drives
 * the production persistVerifiedCallback() and
 * ProviderCallbackReconciliationService.reconcile() through the real
 * PrismaService against the same guarded tables (gate [73] verifier part 4).
 */
import type { Pool, PoolClient } from 'pg';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  commitAsReplica,
  describeGuardedHistory,
  DIGEST_A,
  DIGEST_B,
  expectAllowed,
  expectGuard,
  fixtureId,
  guardedHistoryDatabaseUrl,
  inRollback,
  openPool,
  registerAdmissionCase,
} from '../common/guarded-history-postgres.spec-helper';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { PROVIDER_CALLBACK_CATALOGUE } from './provider-callback-contract.helper';
import { persistVerifiedCallback } from './provider-callback-receipt-store.helper';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';
import type { ProviderCallbackVerdict } from './provider-callback-verifier.helper';

const T = fixtureId(7303, 1);
const O = fixtureId(7303, 2);
const T_CASCADE = fixtureId(7303, 3);
const ACTOR = fixtureId(7303, 4);
const R_RECEIVED = fixtureId(7303, 11);
const R_CONFLICT = fixtureId(7303, 12);
const R_DUPLICATE = fixtureId(7303, 13);
const R_RECONCILED = fixtureId(7303, 14);
const R_FULL = fixtureId(7303, 15);
const R_CASCADE = fixtureId(7303, 16);
const REC_OPEN = fixtureId(7303, 21);
const REC_DONE = fixtureId(7303, 22);
const RECEIPTS = 'provider_callback_receipts.history_guard';
const RECONCILIATIONS = 'provider_callback_reconciliations.history_guard';

/** A 64-character delivery-nonce digest, low entropy by construction. */
const nonce = (n: number) => String(n).padStart(64, '0');
const nonceArray = (from: number, to: number) =>
  `ARRAY[${Array.from({ length: to - from + 1 }, (_, i) => `'${nonce(from + i)}'`).join(', ')}]::char(64)[]`;

function receiptRow(
  id: string,
  state: string,
  version: number,
  nonces: string,
  tenant = T,
): string {
  return `INSERT INTO public.provider_callback_receipts
    (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
     environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
     received_at, verified_at, state, retained_result, version)
    VALUES ('${id}', '${tenant}', ${tenant === T ? `'${O}'` : 'NULL'}, 'fixture.collection', 1, 'account-ref-1',
     'sandbox', 'event-${id}', '${DIGEST_A}', 'key-1', ${nonces}, 0,
     now(), now(), '${state}', '{"status":"ok"}', ${version});`;
}

function reconciliationRow(
  id: string,
  kind: string,
  outcome: string | null,
): string {
  return `INSERT INTO public.provider_callback_reconciliations
    (id, tenant_id, organization_id, receipt_id, kind, raw_body_sha256, outcome, reason, actor_id, intent_id)
    VALUES ('${id}', '${T}', '${O}', '${R_RECEIVED}', '${kind}', '${DIGEST_B}',
     ${outcome ? `'${outcome}'` : 'NULL'}, ${outcome ? `'Operator reconciled'` : 'NULL'},
     ${outcome ? `'${ACTOR}'` : 'NULL'}, ${outcome ? `'${id}'` : 'NULL'});`;
}

const tenantRow = `INSERT INTO public.tenants (id, name, type, slug, country_code)
  VALUES ('${T_CASCADE}', 'Cascade proof', 'standalone', 'gate73-cascade-proof', 'KE');`;

registerAdmissionCase('provider callback history guard');

describeGuardedHistory(
  'gate 73 part 5: provider callback guarded history (feature 55 FR-004, FR-005)',
  () => {
    let pool: Pool;
    const receipts = [
      R_RECEIVED,
      R_CONFLICT,
      R_DUPLICATE,
      R_RECONCILED,
      R_FULL,
      R_CASCADE,
    ];
    const removeRows = `
    DELETE FROM public.provider_callback_reconciliations WHERE id IN ('${REC_OPEN}', '${REC_DONE}');
    DELETE FROM public.provider_callback_receipts WHERE id IN (${receipts.map((id) => `'${id}'`).join(', ')});
    DELETE FROM public.tenants WHERE id = '${T_CASCADE}';`;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeRows +
          tenantRow +
          receiptRow(R_RECEIVED, 'RECEIVED', 1, nonceArray(1, 1)) +
          receiptRow(R_CONFLICT, 'CONFLICT', 1, nonceArray(1, 1)) +
          receiptRow(R_DUPLICATE, 'DUPLICATE', 1, nonceArray(1, 1)) +
          receiptRow(R_RECONCILED, 'RECONCILED', 2, nonceArray(1, 1)) +
          receiptRow(R_FULL, 'RECEIVED', 1, nonceArray(1, 16)) +
          receiptRow(R_CASCADE, 'RECEIVED', 1, nonceArray(1, 1), T_CASCADE) +
          reconciliationRow(REC_OPEN, 'CONFLICT', null) +
          reconciliationRow(REC_DONE, 'OPERATOR', 'RECONCILED'),
      );
    });
    afterAll(async () => {
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });
    const inCase = (body: (db: PoolClient) => Promise<void>) =>
      inRollback(pool, body);

    /** provider-callback-receipt-store.helper.ts: one more nonce, duplicate_count + 1. */
    const duplicateDelivery = (id: string, nonces: string) =>
      `UPDATE public.provider_callback_receipts
       SET delivery_nonces = ${nonces}, duplicate_count = duplicate_count + 1
     WHERE id = '${id}' AND tenant_id = '${T}' AND organization_id = '${O}'`;
    /** provider-callback-reconciliation.service.ts: state -> outcome, version + 1 by compare-and-set. */
    const reconcile = (
      id: string,
      outcome: string,
      base: number,
      versionSet = 'version + 1',
    ) =>
      `UPDATE public.provider_callback_receipts SET state = '${outcome}', version = ${versionSet}
     WHERE id = '${id}' AND tenant_id = '${T}' AND version = ${base}`;

    describe('provider_callback_receipts', () => {
      it('allows a duplicate delivery to append its nonce and count once', () =>
        inCase((db) =>
          expectAllowed(db, duplicateDelivery(R_RECEIVED, nonceArray(1, 2))),
        ));

      it('allows the retained-nonce window to drop the oldest of 16', () =>
        inCase((db) =>
          expectAllowed(db, duplicateDelivery(R_FULL, nonceArray(2, 17))),
        ));

      it.each([
        [R_RECEIVED, 'RECEIVED', 'RECONCILED'],
        [R_RECEIVED, 'RECEIVED', 'REJECTED_LATE'],
        [R_CONFLICT, 'CONFLICT', 'REJECTED_LATE'],
        [R_DUPLICATE, 'DUPLICATE', 'RECONCILED'],
      ])(
        'allows the reconciliation %#: %s -> %s with version + 1',
        (id, _from, to) =>
          inCase((db) => expectAllowed(db, reconcile(id, to, 1))),
      );

      it('allows an updated_at-only touch', () =>
        inCase((db) =>
          expectAllowed(
            db,
            `UPDATE public.provider_callback_receipts SET updated_at = now() WHERE id = '${R_RECEIVED}'`,
          ),
        ));

      it.each([
        ['digest', `raw_body_sha256 = '${DIGEST_B}'`],
        ['provider event id', `provider_event_id = 'event-rewritten'`],
        ['provider operation', `provider_operation = 'fixture.refund'`],
        ['provider account', `provider_account_ref = 'account-ref-2'`],
        ['environment', `environment = 'production'`],
        ['key', `key_id = 'key-2'`],
        ['received time', `received_at = received_at - interval '1 hour'`],
        ['verified time', `verified_at = verified_at - interval '1 hour'`],
        ['retained result', `retained_result = '{"status":"failed"}'`],
        ['intent', `intent_id = '${ACTOR}'`],
        ['effect', `effect_id = '${ACTOR}'`],
        ['tenant', `tenant_id = '${T_CASCADE}'`],
      ])('refuses a change to the receipt fact (%s)', (_label, set) =>
        inCase((db) =>
          expectGuard(
            db,
            `UPDATE public.provider_callback_receipts SET ${set} WHERE id = '${R_RECEIVED}'`,
            RECEIPTS,
            'receipt_fact_immutable',
          ),
        ),
      );

      it('refuses a second outcome and a backward state', () =>
        inCase(async (db) => {
          await expectGuard(
            db,
            reconcile(R_RECONCILED, 'REJECTED_LATE', 2),
            RECEIPTS,
            'state_transition_undeclared',
          );
          await expectGuard(
            db,
            reconcile(R_RECONCILED, 'RECEIVED', 2),
            RECEIPTS,
            'state_transition_undeclared',
          );
        }));

      it.each([
        [
          'version unchanged',
          reconcile(R_RECEIVED, 'RECONCILED', 1, 'version'),
        ],
        ['version + 2', reconcile(R_RECEIVED, 'RECONCILED', 1, 'version + 2')],
        [
          'version rewritten alone',
          `UPDATE public.provider_callback_receipts SET version = 7 WHERE id = '${R_RECEIVED}'`,
        ],
        ['RECEIVED -> CONFLICT', reconcile(R_RECEIVED, 'CONFLICT', 1)],
        ['RECEIVED -> DUPLICATE', reconcile(R_RECEIVED, 'DUPLICATE', 1)],
        [
          'reconciliation together with a nonce change',
          `UPDATE public.provider_callback_receipts SET state = 'RECONCILED', version = version + 1,
           delivery_nonces = ${nonceArray(1, 2)}, duplicate_count = duplicate_count + 1 WHERE id = '${R_RECEIVED}'`,
        ],
      ])('refuses an undeclared state move (%s)', (_label, sql) =>
        inCase((db) =>
          expectGuard(db, sql, RECEIPTS, 'state_transition_undeclared'),
        ),
      );

      it('NOT_PROVEN: feature 55 RECEIVED -> APPLIED is undecided (no effect port is bound in V1); refused', () =>
        inCase((db) =>
          expectGuard(
            db,
            reconcile(R_RECEIVED, 'APPLIED', 1),
            RECEIPTS,
            'state_transition_undeclared',
          ),
        ));

      it.each([
        [
          'count + 2',
          `UPDATE public.provider_callback_receipts SET delivery_nonces = ${nonceArray(1, 2)}, duplicate_count = duplicate_count + 2 WHERE id = '${R_RECEIVED}'`,
        ],
        [
          'count + 1 without a nonce',
          `UPDATE public.provider_callback_receipts SET duplicate_count = duplicate_count + 1 WHERE id = '${R_RECEIVED}'`,
        ],
        [
          'nonces replaced, not appended',
          duplicateDelivery(R_RECEIVED, nonceArray(5, 6)),
        ],
        [
          'nonce appended without the count',
          `UPDATE public.provider_callback_receipts SET delivery_nonces = ${nonceArray(1, 2)} WHERE id = '${R_RECEIVED}'`,
        ],
        ['nonces emptied', duplicateDelivery(R_RECEIVED, `'{}'::char(64)[]`)],
      ])('refuses a malformed duplicate delivery (%s)', (_label, sql) =>
        inCase((db) =>
          expectGuard(db, sql, RECEIPTS, 'duplicate_delivery_shape'),
        ),
      );

      it('refuses DELETE and TRUNCATE', () =>
        inCase(async (db) => {
          await expectGuard(
            db,
            `DELETE FROM public.provider_callback_receipts WHERE id = '${R_DUPLICATE}'`,
            RECEIPTS,
            'delete_refused',
          );
          await expectGuard(
            db,
            'TRUNCATE public.provider_callback_receipts, public.provider_callback_reconciliations',
            RECEIPTS,
            'truncate_refused',
          );
        }));

      it('refuses a tenant hard delete that would cascade into a receipt (accepted feature 14 behaviour)', () =>
        inCase((db) =>
          expectGuard(
            db,
            `DELETE FROM public.tenants WHERE id = '${T_CASCADE}'`,
            RECEIPTS,
            'delete_refused',
          ),
        ));
    });

    describe('provider_callback_reconciliations', () => {
      it('allows the one outcome on an open reconciliation, naming the actor', () =>
        inCase((db) =>
          expectAllowed(
            db,
            `UPDATE public.provider_callback_reconciliations SET outcome = 'RECONCILED', actor_id = '${ACTOR}'
           WHERE receipt_id = '${R_RECEIVED}' AND tenant_id = '${T}' AND outcome IS NULL`,
          ),
        ));

      it.each([
        ['a second outcome', REC_DONE, `outcome = 'REJECTED_LATE'`],
        ['the outcome cleared', REC_DONE, 'outcome = NULL'],
        ['a different actor on a decided row', REC_DONE, `actor_id = '${T}'`],
        ['an outcome without an actor', REC_OPEN, `outcome = 'RECONCILED'`],
        ['an actor without an outcome', REC_OPEN, `actor_id = '${ACTOR}'`],
      ])('refuses %s', (_label, id, set) =>
        inCase((db) =>
          expectGuard(
            db,
            `UPDATE public.provider_callback_reconciliations SET ${set} WHERE id = '${id}'`,
            RECONCILIATIONS,
            'outcome_once',
          ),
        ),
      );

      it.each([
        ['digest', `raw_body_sha256 = '${DIGEST_A}'`],
        ['kind', `kind = 'LATE'`],
        ['receipt', `receipt_id = '${R_CONFLICT}'`],
        ['reason', `reason = 'Rewritten'`],
        ['intent', `intent_id = '${ACTOR}'`],
        ['created time', `created_at = created_at - interval '1 day'`],
        [
          'digest with an otherwise allowed outcome',
          `raw_body_sha256 = '${DIGEST_A}', outcome = 'RECONCILED', actor_id = '${ACTOR}'`,
        ],
      ])('refuses a change to the reconciliation fact (%s)', (_label, set) =>
        inCase((db) =>
          expectGuard(
            db,
            `UPDATE public.provider_callback_reconciliations SET ${set} WHERE id = '${REC_OPEN}'`,
            RECONCILIATIONS,
            'reconciliation_fact_immutable',
          ),
        ),
      );

      it('refuses DELETE and TRUNCATE', () =>
        inCase(async (db) => {
          await expectGuard(
            db,
            `DELETE FROM public.provider_callback_reconciliations WHERE id = '${REC_OPEN}'`,
            RECONCILIATIONS,
            'delete_refused',
          );
          await expectGuard(
            db,
            'TRUNCATE public.provider_callback_reconciliations',
            RECONCILIATIONS,
            'truncate_refused',
          );
        }));
    });
  },
);

/* ------------------------------------------------------------------------- */
/* Production code against the guarded tables (verifier part 4).              */
/* ------------------------------------------------------------------------- */

const PT = fixtureId(7316, 1);
const PO = fixtureId(7316, 2);
const OPERATOR = fixtureId(7316, 3);
const OTHER_OPERATOR = fixtureId(7316, 4);
const PR_OPEN = fixtureId(7316, 11);
const PR_SEALED = fixtureId(7316, 12);
const PREC_OPEN = fixtureId(7316, 21);
const PREC_SEALED = fixtureId(7316, 22);
const CONTRACT = PROVIDER_CALLBACK_CATALOGUE[0];
// The school the route guards admit; the service reads the live grant again.
const SCOPE = { tenantWide: false, organizationIds: [PO] };
const ACCOUNT_REF = 'gate73-account';

function productionReceipt(id: string): string {
  return `INSERT INTO public.provider_callback_receipts
    (id, tenant_id, organization_id, provider_operation, contract_version, provider_account_ref,
     environment, provider_event_id, raw_body_sha256, key_id, delivery_nonces, duplicate_count,
     received_at, verified_at, state, retained_result, version)
    VALUES ('${id}', '${PT}', '${PO}', '${CONTRACT.providerOperation}', ${CONTRACT.contractVersion}, '${ACCOUNT_REF}',
     'sandbox', 'event-${id}', '${DIGEST_A}', 'key-1', ARRAY['${'1'.repeat(64)}']::char(64)[], 0,
     now(), now(), 'RECEIVED', '{"status":"ok"}', 1);`;
}

/** An open CONFLICT reconciliation; `actor` set means an actor was already recorded (sealed). */
function openReconciliation(
  id: string,
  receipt: string,
  actor: string | null,
): string {
  return `INSERT INTO public.provider_callback_reconciliations
    (id, tenant_id, organization_id, receipt_id, kind, raw_body_sha256, actor_id)
    VALUES ('${id}', '${PT}', '${PO}', '${receipt}', 'CONFLICT', '${DIGEST_B}', ${actor ? `'${actor}'` : 'NULL'});`;
}

const productionCallbackFixtures =
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
     VALUES ('${PT}', 'Callback service proof', 'standalone', 'gate73-callback-service-proof', 'KE');
   INSERT INTO public.organizations (id, tenant_id, name, type)
     VALUES ('${PO}', '${PT}', 'Callback service school', 'school');
   INSERT INTO public.users (id, email, first_name, last_name) VALUES
     ('${OPERATOR}', 'gate73.operator@example.org', 'Gate73', 'Operator'),
     ('${OTHER_OPERATOR}', 'gate73.other.operator@example.org', 'Gate73', 'Other');
   INSERT INTO public.schools (tenant_id, organization_id, name)
     VALUES ('${PT}', '${PO}', 'Callback service school');
   INSERT INTO public.profiles (id, tenant_id, email, full_name, status)
     VALUES ('${OPERATOR}', '${PT}', 'gate73.operator@example.org', 'Gate73 Operator', 'active');
   INSERT INTO public.access_grants
     (tenant_id, scope_kind, organization_id, principal_id, role, operations, status,
      effective_from, granted_by, intent_id, request_digest, grant_key)
     VALUES
     ('${PT}', 'SCHOOL', '${PO}', '${OPERATOR}', 'teacher', ARRAY['${ROLE_CAPABILITIES.teacher.join("','")}'], 'ACTIVE',
      now() - interval '1 minute', '${OTHER_OPERATOR}', '${fixtureId(7316, 41)}', '${DIGEST_A}', '${'4'.repeat(64)}'),
     ('${PT}', 'SCHOOL', '${PO}', '${OPERATOR}', NULL, ARRAY['provider.callback.reconcile'], 'ACTIVE',
      now() - interval '1 minute', '${OTHER_OPERATOR}', '${fixtureId(7316, 42)}', '${DIGEST_A}', '${'5'.repeat(64)}');
   INSERT INTO public.provider_operation_contracts
     (provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes)
     VALUES ('${CONTRACT.providerOperation}', ${CONTRACT.contractVersion}, '${CONTRACT.callbackClass}',
      '${CONTRACT.algorithm}', ${CONTRACT.replayWindowSeconds}, ${CONTRACT.payloadMaxBytes});` +
  productionReceipt(PR_OPEN) +
  openReconciliation(PREC_OPEN, PR_OPEN, null) +
  productionReceipt(PR_SEALED) +
  // Another operator was already recorded on the open reconciliation: sealed.
  openReconciliation(PREC_SEALED, PR_SEALED, OTHER_OPERATOR);

const removeProductionCallbackRows = `
  DELETE FROM public.audit_logs WHERE tenant_id = '${PT}';
  DELETE FROM public.provider_callback_reconciliations WHERE tenant_id = '${PT}';
  DELETE FROM public.provider_callback_receipts WHERE tenant_id = '${PT}';
  DELETE FROM public.provider_operation_contracts
    WHERE provider_operation = '${CONTRACT.providerOperation}' AND contract_version = ${CONTRACT.contractVersion};
  DELETE FROM public.access_grants WHERE tenant_id = '${PT}';
  DELETE FROM public.profiles WHERE tenant_id = '${PT}';
  DELETE FROM public.schools WHERE tenant_id = '${PT}';
  DELETE FROM public.organizations WHERE tenant_id = '${PT}';
  DELETE FROM public.tenants WHERE id = '${PT}';
  DELETE FROM public.users WHERE id IN ('${OPERATOR}', '${OTHER_OPERATOR}');`;

/** One verified delivery of event `eventId`, as verifyProviderCallback() returns it. */
function verifiedDelivery(
  eventId: string,
  bodyDigest: string,
  nonceDigit: string,
): Extract<ProviderCallbackVerdict, { ok: true }> {
  return {
    ok: true,
    providerEventId: eventId,
    signedAtSeconds: 1_800_000_000,
    keyId: 'key-1',
    rawBodySha256: bodyDigest,
    deliveryNonceSha256: nonceDigit.repeat(64),
    route: {
      tenantId: PT,
      organizationId: PO,
      providerAccountRef: ACCOUNT_REF,
      environment: 'sandbox',
      keys: [],
    },
  };
}

describeGuardedHistory(
  'gate 73 verifier part 4: persistVerifiedCallback() and ProviderCallbackReconciliationService against the guarded tables (feature 55 FR-004, FR-005)',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    let reconciliation: ProviderCallbackReconciliationService;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeProductionCallbackRows + productionCallbackFixtures,
      );
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
      reconciliation = new ProviderCallbackReconciliationService(prisma);
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeProductionCallbackRows);
      await pool.end();
    });
    /** ProviderCallbackService.persist(): one transaction per delivery. */
    const deliver = (eventId: string, body: string, nonceDigit: string) =>
      prisma.$transaction((tx) =>
        persistVerifiedCallback(
          tx,
          CONTRACT,
          verifiedDelivery(eventId, body, nonceDigit),
          Buffer.from('{"type":"email.delivered"}'),
          new Date(),
        ),
      );

    it('persistVerifiedCallback() records a new event, then a duplicate and a conflicting delivery, with the guards installed', async () => {
      const first = await deliver('gate73-event-1', DIGEST_A, '2');
      expect(first).toMatchObject({
        kind: 'acknowledged',
        outcome: 'received',
      });
      const duplicate = await deliver('gate73-event-1', DIGEST_A, '3');
      expect(duplicate).toMatchObject({
        kind: 'acknowledged',
        outcome: 'duplicate',
      });
      const conflict = await deliver('gate73-event-1', DIGEST_B, '4');
      expect(conflict).toMatchObject({
        kind: 'acknowledged',
        outcome: 'conflict',
      });
      const receipt = await prisma.provider_callback_receipts.findFirstOrThrow({
        where: { tenant_id: PT, provider_event_id: 'gate73-event-1' },
        select: {
          id: true,
          state: true,
          version: true,
          duplicate_count: true,
          delivery_nonces: true,
          raw_body_sha256: true,
        },
      });
      expect(receipt).toMatchObject({
        state: 'RECEIVED',
        version: 1,
        duplicate_count: 2,
        raw_body_sha256: DIGEST_A,
      });
      expect(receipt.delivery_nonces).toEqual(
        ['2', '3', '4'].map((d) => d.repeat(64)),
      );
      expect(
        await prisma.provider_callback_reconciliations.count({
          where: {
            tenant_id: PT,
            receipt_id: receipt.id,
            kind: 'CONFLICT',
            outcome: null,
          },
        }),
      ).toBe(1);
    });

    it('reconcile() succeeds with the guards installed: receipt RECEIVED -> RECONCILED (version + 1), the open reconciliation names its operator once', async () => {
      const view = await reconciliation.reconcile(
        PT,
        OPERATOR,
        PR_OPEN,
        {
          intent_id: fixtureId(7316, 31),
          outcome: 'RECONCILED',
          reason: 'Provider statement checked',
          base_version: 1,
        },
        SCOPE,
      );
      expect(view).toMatchObject({
        id: PR_OPEN,
        state: 'RECONCILED',
        version: 2,
      });
      const open =
        await prisma.provider_callback_reconciliations.findFirstOrThrow({
          where: { id: PREC_OPEN, tenant_id: PT },
          select: { outcome: true, actor_id: true },
        });
      expect(open).toEqual({ outcome: 'RECONCILED', actor_id: OPERATOR });
    });

    it('reconcile() over a sealed reconciliation actor is refused by the database and surfaces PROVIDER.CALLBACK.RECEIPT_STALE (409), changing nothing', async () => {
      const error: unknown = await reconciliation
        .reconcile(
          PT,
          OPERATOR,
          PR_SEALED,
          {
            intent_id: fixtureId(7316, 32),
            outcome: 'RECONCILED',
            reason: 'Provider statement checked',
            base_version: 1,
          },
          SCOPE,
        )
        .then(
          () => new Error('the service accepted the change'),
          (e: unknown) => e,
        );
      if (!(error instanceof DomainException)) throw error;
      expect({ code: error.code, status: error.getStatus() }).toEqual({
        code: ErrorCode.PROVIDER_CALLBACK_RECEIPT_STALE,
        status: 409,
      });
      // The refusal rolled back the receipt's own transition in the same transaction.
      const receipt = await prisma.provider_callback_receipts.findFirstOrThrow({
        where: { id: PR_SEALED, tenant_id: PT },
        select: { state: true, version: true },
      });
      expect(receipt).toEqual({ state: 'RECEIVED', version: 1 });
      const sealed =
        await prisma.provider_callback_reconciliations.findFirstOrThrow({
          where: { id: PREC_SEALED, tenant_id: PT },
          select: { outcome: true, actor_id: true },
        });
      expect(sealed).toEqual({ outcome: null, actor_id: OTHER_OPERATOR });
    });
  },
);
