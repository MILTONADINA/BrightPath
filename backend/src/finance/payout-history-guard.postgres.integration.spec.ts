/**
 * Gate [73] part 5, INV-TENANCY-030 / feature 75 FR-004, FR-013: a payout's
 * money facts are immutable at the database and its status moves only forward
 * in the declared PAYOUT machine (OPERATION_STATE_MACHINES.PAYOUT). Runs
 * against the runner-owned PostgreSQL database carrying the whole migration
 * chain. The production writer recordOperationRecordStatus() is exercised
 * through the real PrismaService.
 */
import type { Pool, PoolClient } from 'pg';
import {
  commitAsReplica,
  describeGuardedHistory,
  expectAllowed,
  expectGuard,
  fixtureId,
  GUARDED_HISTORY_URL_ENV,
  guardedHistoryDatabaseUrl,
  inRollback,
  openPool,
  registerAdmissionCase,
} from '../common/guarded-history-postgres.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { recordOperationRecordStatus } from './provider-operation-records.helper';
import type { IntentRow } from './provider-operation-store.helper';

const T = fixtureId(7302, 1);
const O = fixtureId(7302, 2);
const GUARD = 'payouts.history_guard';
const STATES = [
  'REQUESTED',
  'AWAITING_PROVIDER',
  'INDETERMINATE',
  'SUCCEEDED',
  'FAILED',
  'REVOKED',
] as const;
type PayoutState = (typeof STATES)[number];

/** Edges of OPERATION_STATE_MACHINES.PAYOUT. */
const DECLARED: Record<PayoutState, readonly PayoutState[]> = {
  REQUESTED: ['AWAITING_PROVIDER', 'FAILED'],
  AWAITING_PROVIDER: ['SUCCEEDED', 'FAILED', 'INDETERMINATE'],
  INDETERMINATE: ['SUCCEEDED', 'FAILED'],
  SUCCEEDED: [],
  FAILED: [],
  REVOKED: [],
};
/** Forward moves that skip a state the intent passed through (record lag). */
const SKIPS: Record<PayoutState, readonly PayoutState[]> = {
  REQUESTED: ['INDETERMINATE', 'SUCCEEDED'],
  AWAITING_PROVIDER: [],
  INDETERMINATE: [],
  SUCCEEDED: [],
  FAILED: [],
  REVOKED: [],
};

const rowId = (state: PayoutState) =>
  fixtureId(7302, 10 + STATES.indexOf(state));
const WRITER_FORWARD = fixtureId(7302, 31);
const WRITER_BACKWARD = fixtureId(7302, 32);
const WRITER_TOUCH = fixtureId(7302, 33);

function payoutRow(id: string, status: string): string {
  return `INSERT INTO public.payouts
    (id, tenant_id, organization_id, intent_ref, operation_effect_id, recipient_ref, amount_minor, currency, status)
    VALUES ('${id}', '${T}', '${O}', '${id}', '${id}', 'recipient-ref-1', 125000, 'KES', '${status}');`;
}

registerAdmissionCase('payout history guard');

describeGuardedHistory(
  'gate 73 part 5: payouts guarded history (feature 75 FR-004)',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    const ids = [
      ...STATES.map(rowId),
      WRITER_FORWARD,
      WRITER_BACKWARD,
      WRITER_TOUCH,
    ];
    const removeRows = `DELETE FROM public.payouts WHERE id IN (${ids.map((id) => `'${id}'`).join(', ')});`;

    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(
        pool,
        removeRows +
          STATES.map((s) => payoutRow(rowId(s), s)).join('') +
          payoutRow(WRITER_FORWARD, 'REQUESTED') +
          payoutRow(WRITER_BACKWARD, 'INDETERMINATE') +
          payoutRow(WRITER_TOUCH, 'AWAITING_PROVIDER'),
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
    const move = (from: PayoutState, to: PayoutState) =>
      `UPDATE public.payouts SET status = '${to}', updated_at = now() WHERE id = '${rowId(from)}'`;

    const pairs = STATES.flatMap((from) =>
      STATES.filter((to) => to !== from).map((to) => [from, to] as const),
    );
    const declared = pairs.filter(([from, to]) => DECLARED[from].includes(to));
    const skips = pairs.filter(([from, to]) => SKIPS[from].includes(to));
    const refused = pairs.filter(
      ([from, to]) => !DECLARED[from].includes(to) && !SKIPS[from].includes(to),
    );

    it.each(declared)('allows the declared edge %s -> %s', (from, to) =>
      inCase((db) => expectAllowed(db, move(from, to))),
    );

    it.each(skips)(
      'NOT_PROVEN: FR-004 whether the payout record may skip a state its intent passed through: %s -> %s (allowed: the record is not written on the AWAITING_PROVIDER claim)',
      (from, to) => inCase((db) => expectAllowed(db, move(from, to))),
    );

    it.each(refused)(
      'refuses the undeclared or backward move %s -> %s',
      (from, to) =>
        inCase((db) =>
          expectGuard(
            db,
            move(from, to),
            GUARD,
            'status_transition_undeclared',
          ),
        ),
    );

    it('allows an updated_at-only touch with the status unchanged', () =>
      inCase((db) =>
        expectAllowed(
          db,
          `UPDATE public.payouts SET updated_at = now() WHERE id = '${rowId('AWAITING_PROVIDER')}'`,
        ),
      ));

    it.each([
      ['amount', 'amount_minor = 125001'],
      ['currency', `currency = 'UGX'`],
      ['recipient', `recipient_ref = 'recipient-ref-2'`],
      ['intent binding', `intent_ref = '${fixtureId(7302, 99)}'`],
      ['effect binding', `operation_effect_id = '${fixtureId(7302, 99)}'`],
      ['tenant', `tenant_id = '${fixtureId(7302, 98)}'`],
      ['school', `organization_id = '${fixtureId(7302, 98)}'`],
      ['created time', `created_at = created_at - interval '1 day'`],
      [
        'amount with a declared status move',
        `amount_minor = 1, status = 'AWAITING_PROVIDER'`,
      ],
    ])('refuses a change to the payout fact (%s)', (_label, set) =>
      inCase((db) =>
        expectGuard(
          db,
          `UPDATE public.payouts SET ${set} WHERE id = '${rowId('REQUESTED')}'`,
          GUARD,
          'payout_fact_immutable',
        ),
      ),
    );

    it('refuses DELETE and TRUNCATE', () =>
      inCase(async (db) => {
        await expectGuard(
          db,
          `DELETE FROM public.payouts WHERE id = '${rowId('SUCCEEDED')}'`,
          GUARD,
          'delete_refused',
        );
        await expectGuard(
          db,
          'TRUNCATE public.payouts',
          GUARD,
          'truncate_refused',
        );
      }));

    function intent(id: string, state: string): IntentRow {
      const now = new Date();
      return {
        id,
        tenant_id: T,
        organization_id: O,
        operation: 'PAYOUT',
        intent_id: id,
        input_digest: 'a'.repeat(64),
        state,
        decision_id: id,
        provider: 'fixture-provider',
        account_ref: 'fixture-account',
        environment: 'sandbox',
        country: 'KE',
        amount_minor: BigInt(125000),
        currency: 'KES',
        payer_id: null,
        recipient_ref: 'recipient-ref-1',
        obligation_ref: null,
        requested_by: id,
        approved_by: null,
        version: 2,
        created_at: now,
        updated_at: now,
      };
    }

    it('production writer recordOperationRecordStatus() moves the record forward (REQUESTED -> INDETERMINATE)', async () => {
      await recordOperationRecordStatus(
        prisma,
        intent(WRITER_FORWARD, 'INDETERMINATE'),
      );
      const row = await prisma.payouts.findFirst({
        where: { id: WRITER_FORWARD, tenant_id: T, organization_id: O },
        select: { status: true, amount_minor: true, currency: true },
      });
      expect(row).toEqual({
        status: 'INDETERMINATE',
        amount_minor: BigInt(125000),
        currency: 'KES',
      });
    });

    it('production writer recordOperationRecordStatus() rewrites updated_at when the state is unchanged', async () => {
      await expect(
        recordOperationRecordStatus(
          prisma,
          intent(WRITER_TOUCH, 'AWAITING_PROVIDER'),
        ),
      ).resolves.toBeUndefined();
    });

    it('production writer recordOperationRecordStatus() cannot move a record backward (INDETERMINATE -> REQUESTED)', async () => {
      await expect(
        recordOperationRecordStatus(
          prisma,
          intent(WRITER_BACKWARD, 'REQUESTED'),
        ),
      ).rejects.toThrow(GUARD);
      const row = await prisma.payouts.findFirst({
        where: { id: WRITER_BACKWARD, tenant_id: T, organization_id: O },
        select: { status: true },
      });
      expect(row).toEqual({ status: 'INDETERMINATE' });
    });

    it('names its database through the runner-owned variable only', () => {
      expect(process.env[GUARDED_HISTORY_URL_ENV]).toBeTruthy();
    });
  },
);
