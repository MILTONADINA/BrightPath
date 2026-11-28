/**
 * Gate [73] verifier part 5, INV-TENANCY-030 / feature 25 FR-009: the committed
 * result of a native offline intent receipt never changes. "The idempotent
 * replay returns the one existing result" (BP-BLUEPRINT-0390-AC-001), so the
 * intent identity, request digest and reconciliation identity are immutable,
 * the state only moves forward, a committed or failed receipt is final, the
 * server-issued effect ids only grow, and no receipt is deleted or truncated.
 * Runs against the runner-owned PostgreSQL database carrying the whole
 * migration chain. The production read path (NativeOfflineJourneysHelper,
 * readStatus) runs through the real PrismaService; registration is
 * non-activating (no admitted catalogue operation, LB-09), so receipts are
 * seeded directly.
 */
import type { Pool, PoolClient } from 'pg';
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
import { PrismaService } from '../prisma/prisma.service';
import { NativeOfflineJourneysHelper } from './native-offline-journeys.helper';

const T = fixtureId(7305, 1);
const O = fixtureId(7305, 2);
const U = fixtureId(7305, 3);
const ROLE = fixtureId(7305, 4);
const SCHOOL = fixtureId(7305, 5);
const R_RECEIVED = fixtureId(7305, 11);
const R_INDETERMINATE = fixtureId(7305, 12);
const R_COMMITTED = fixtureId(7305, 13);
const R_FAILED = fixtureId(7305, 14);
const EFFECT_1 = fixtureId(7305, 21);
const EFFECT_2 = fixtureId(7305, 22);
const RECON = fixtureId(7305, 31);
const OTHER = fixtureId(7305, 99);
const GUARD = 'native_offline_intent_receipts.history_guard';

function receipt(id: string, state: string, effects: string[]): string {
  const array = `ARRAY[${effects.map((e) => `'${e}'`).join(', ')}]::uuid[]`;
  return `INSERT INTO public.native_offline_intent_receipts
    (id, tenant_id, organization_id, owner_user_id, intent_id, catalogue_operation_id,
     request_digest, reconciliation_id, state, effect_ids)
    VALUES ('${id}', '${T}', '${O}', '${U}', '${id}', 'attendance.mark.submit',
     '${DIGEST_A}', '${RECON}', '${state}', ${array});`;
}

const update = (id: string, set: string) =>
  `UPDATE public.native_offline_intent_receipts SET ${set} WHERE id = '${id}'`;

registerAdmissionCase('native offline intent receipt history guard');

describeGuardedHistory(
  'gate 73 verifier part 5: native_offline_intent_receipts guarded history (feature 25 FR-009)',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    const receipts = [R_RECEIVED, R_INDETERMINATE, R_COMMITTED, R_FAILED];
    const removeRows = `
    DELETE FROM public.native_offline_intent_receipts WHERE id IN (${receipts.map((id) => `'${id}'`).join(', ')});
    DELETE FROM public.user_roles WHERE id = '${ROLE}';
    DELETE FROM public.schools WHERE id = '${SCHOOL}';
    DELETE FROM public.organizations WHERE id = '${O}';
    DELETE FROM public.tenants WHERE id = '${T}';`;

    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeRows +
          `INSERT INTO public.tenants (id, name, type, slug, country_code, status, is_active)
           VALUES ('${T}', 'Offline receipt proof', 'standalone', 'gate73-offline-receipts', 'KE', 'active', true);
           INSERT INTO public.organizations (id, tenant_id, name, type)
           VALUES ('${O}', '${T}', 'Offline receipt school', 'school');
           INSERT INTO public.schools (id, tenant_id, organization_id, name, is_active)
           VALUES ('${SCHOOL}', '${T}', '${O}', 'Offline receipt school', true);
           INSERT INTO public.user_roles (id, user_id, tenant_id, organization_id, role)
           VALUES ('${ROLE}', '${U}', '${T}', '${O}', 'teacher');` +
          receipt(R_RECEIVED, 'received', []) +
          receipt(R_INDETERMINATE, 'indeterminate', [EFFECT_1]) +
          receipt(R_COMMITTED, 'committed', [EFFECT_1]) +
          receipt(R_FAILED, 'failed', []),
      );
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });
    const inCase = (body: (db: PoolClient) => Promise<void>) =>
      inRollback(pool, body);

    it('allows received -> committed with the server-issued effect ids', () =>
      inCase((db) =>
        expectAllowed(
          db,
          update(
            R_RECEIVED,
            `state = 'committed', effect_ids = ARRAY['${EFFECT_1}']::uuid[], updated_at = now()`,
          ),
        ),
      ));

    it('allows received -> indeterminate and received -> failed', () =>
      inCase(async (db) => {
        await expectAllowed(db, update(R_RECEIVED, `state = 'indeterminate'`));
        await expectAllowed(db, update(R_RECEIVED, `state = 'failed'`));
      }));

    it('allows indeterminate -> committed with a further effect id; the committed result is then final', () =>
      inCase(async (db) => {
        await expectAllowed(
          db,
          update(
            R_INDETERMINATE,
            `state = 'committed', effect_ids = ARRAY['${EFFECT_1}', '${EFFECT_2}']::uuid[]`,
          ),
        );
        await expectGuard(
          db,
          update(R_INDETERMINATE, `state = 'failed'`),
          GUARD,
          'final_result_immutable',
        );
      }));

    it('allows a no-op update of a final receipt (nothing changes)', () =>
      inCase((db) => expectAllowed(db, update(R_COMMITTED, 'state = state'))));

    it('refuses any change to a committed result: state, effect ids or timestamp', () =>
      inCase(async (db) => {
        for (const set of [
          `state = 'failed'`,
          `effect_ids = ARRAY['${EFFECT_1}', '${EFFECT_2}']::uuid[]`,
          `effect_ids = '{}'::uuid[]`,
          `updated_at = now() + interval '1 day'`,
        ]) {
          await expectGuard(
            db,
            update(R_COMMITTED, set),
            GUARD,
            'final_result_immutable',
          );
        }
      }));

    it('refuses reopening a failed receipt', () =>
      inCase((db) =>
        expectGuard(
          db,
          update(R_FAILED, `state = 'received'`),
          GUARD,
          'final_result_immutable',
        ),
      ));

    it('refuses moving the state backwards', () =>
      inCase((db) =>
        expectGuard(
          db,
          update(R_INDETERMINATE, `state = 'received'`),
          GUARD,
          'state_forward_only',
        ),
      ));

    it('refuses dropping a server-issued effect id before the receipt is final', () =>
      inCase((db) =>
        expectGuard(
          db,
          update(R_INDETERMINATE, `effect_ids = ARRAY['${EFFECT_2}']::uuid[]`),
          GUARD,
          'effect_ids_retained',
        ),
      ));

    it.each([
      ['intent_id', `intent_id = '${OTHER}'`],
      ['request_digest', `request_digest = '${DIGEST_B}'`],
      ['reconciliation_id', `reconciliation_id = '${OTHER}'`],
      ['catalogue_operation_id', `catalogue_operation_id = 'fees.pay'`],
      ['owner_user_id', `owner_user_id = '${OTHER}'`],
      ['created_at', `created_at = now() - interval '1 day'`],
    ])('refuses changing %s, also on an open receipt', (_column, set) =>
      inCase(async (db) => {
        for (const id of [R_RECEIVED, R_COMMITTED]) {
          await expectGuard(
            db,
            update(id, set),
            GUARD,
            'intent_identity_immutable',
          );
        }
      }),
    );

    it('refuses DELETE, a tenant-cascade delete and TRUNCATE ... CASCADE', () =>
      inCase(async (db) => {
        await expectGuard(
          db,
          `DELETE FROM public.native_offline_intent_receipts WHERE id = '${R_FAILED}'`,
          GUARD,
          'delete_refused',
        );
        await expectGuard(
          db,
          `DELETE FROM public.tenants WHERE id = '${T}'`,
          GUARD,
          'delete_refused',
        );
        await expectGuard(
          db,
          'TRUNCATE public.native_offline_intent_receipts CASCADE',
          GUARD,
          'truncate_refused',
        );
      }));

    it('the production read path returns the one committed result through Prisma', async () => {
      const helper = new NativeOfflineJourneysHelper(prisma);
      const status = await helper.readStatus(
        { tenantId: T, organizationId: O, userId: U },
        R_COMMITTED,
      );
      expect(status).toMatchObject({
        intent_id: R_COMMITTED,
        state: 'committed',
        effect_ids: [EFFECT_1],
        reconciliation_id: RECON,
      });
    });
  },
);
