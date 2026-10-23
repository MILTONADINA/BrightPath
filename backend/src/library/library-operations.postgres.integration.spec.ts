import { randomUUID } from 'crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  ForbiddenException,
  GoneException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Pool } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import { viewAs } from '../../test/support/test-double';
import type { LibraryFineLedgerPort } from './library-fine-ledger.helper';
import {
  isTransientTransactionConflict,
  pgSqlState,
} from '../common/pg-error.util';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { AssessLibraryFineDto } from './dto/library.dto';
import { libraryRecordScopeWhere } from './library-organization-scope.helper';

/**
 * BPA-LIBRARY (feature 23) against the REAL boundary: the production services, the
 * generated Prisma client and a real PostgreSQL 17 that has replayed the repository's
 * migration ledger and the library migration. The in-memory fakes of the unit
 * suites prove the logic; only this suite can prove that the SQL the client emits
 * is accepted (a `null` school filter on a NOT NULL column is rejected by Prisma
 * itself, and the fakes accepted it), that the migration's grants, triggers and
 * unique indexes hold, and that the races are decided by the database.
 *
 * It runs as the backend does: every service call goes through a connection that
 * has switched to the narrowed `service_role` (BYPASSRLS, no DELETE, no UPDATE on
 * the append-only tables); fixtures and assertions use the owning connection.
 *
 * Provision and run with scripts/run-r23-library-postgres-proof.sh, or by hand:
 *   R23_LIBRARY_POSTGRES_URL=postgresql://<superuser>@127.0.0.1:<port>/brightpath_r23_library_proof \
 *     npx jest --config ./test/jest-integration.json --runInBand \
 *       --runTestsByPath src/library/library-operations.postgres.integration.spec.ts
 * The database MUST be a dedicated local brightpath_r23_library_* database: the
 * suite truncates the library tables between cases.
 */
const URL_ENV = 'R23_LIBRARY_POSTGRES_URL';

function ownedDatabaseUrl(): string {
  const raw = process.env[URL_ENV];
  if (!raw) throw new Error(`${URL_ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r23_library_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'The library PostgreSQL proof requires its dedicated local database',
    );
  }
  return raw;
}

if (!process.env[URL_ENV]) {
  describe('library PostgreSQL harness admission', () => {
    it('requires an explicitly owned database without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(`${URL_ENV} is required`);
    });
  });
}
const describePg = process.env[URL_ENV]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

// ---------------------------------------------------------------------------
// Fixtures: two tenants. Tenant ONE has two schools and SCHOOL-BOUND role rows
// (user_roles.organization_id set - the ADR-006 shape). Tenant TWO is a single
// school with TENANT-WIDE role rows (organization_id NULL).
// ---------------------------------------------------------------------------
const id = (a: number, b: number) =>
  `23${String(a).padStart(6, '0')}-0000-4000-8000-${String(b).padStart(12, '0')}`;
const T1 = id(1, 1);
const T2 = id(2, 1);
const S1 = id(1, 11);
const S2 = id(1, 12);
const S3 = id(2, 11);
const U = {
  lib: id(3, 1),
  libS2: id(3, 2),
  head: id(3, 3),
  headS2: id(3, 4),
  dual: id(3, 5),
  learner: id(3, 6),
  learner2: id(3, 7),
  learnerS2: id(3, 8),
  libT2: id(4, 1),
  headT2: id(4, 2),
  learnerT2: id(4, 3),
  learner2T2: id(4, 4),
};
const L = [1, 2, 3, 4, 5, 6].map((n) => id(5, n)); // tenant ONE, school S1
const L_S2 = id(5, 20);
const LT2 = [1, 2, 3, 4, 5].map((n) => id(6, n)); // tenant TWO
const POLICY = { T1: '2026-T1', T2: '2026-U1' };

const actor = (userId: string, tenantId = T1) => ({ tenantId, userId });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString();
const dueOn = () => inDays(7).slice(0, 10);

type Settled = PromiseSettledResult<any>;
const outcome = (r: Settled) =>
  r.status === 'fulfilled'
    ? 'OK'
    : `${r.reason?.constructor?.name}:${r.reason?.response?.code ?? r.reason?.status ?? r.reason?.message}`;
const tally = (rs: Settled[]) =>
  rs.reduce<Record<string, number>>((acc, r) => {
    const key = outcome(r);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

describePg(
  'BPA-LIBRARY on a real PostgreSQL (service_role, generated client)',
  () => {
    let admin: Pool;
    let svcPool: Pool;
    let prisma: PrismaClient;
    let service: LibraryService;
    let ledger: ReturnType<typeof makeLedger>;
    let retried = 0;
    const intent = () => randomUUID();
    // The root cause under test: Prisma refuses a null filter on a required
    // column. The wire shape is built from JSON so no type can launder it.
    const nullOrganization = (): Prisma.library_copiesWhereInput => {
      const parsed: unknown = JSON.parse('{"organization_id":null}');
      if (typeof parsed !== 'object' || parsed === null)
        throw new Error('unreachable');
      return viewAs<Prisma.library_copiesWhereInput>(parsed);
    };
    const q = (text: string, values: unknown[] = []) =>
      admin.query(text, values);

    type LedgerPostInput = Parameters<
      LibraryFineLedgerPort['postObligation']
    >[0];
    type LedgerReverseInput = Parameters<
      LibraryFineLedgerPort['reverseObligation']
    >[0];

    function makeLedger() {
      const refs = new Map<string, string>();
      return {
        postObligation: async (input: LedgerPostInput) => {
          if (!refs.has(input.idempotencyKey))
            refs.set(input.idempotencyKey, `LED-${refs.size + 1}`);
          return { ledgerRef: refs.get(input.idempotencyKey) as string };
        },
        holdCollection: async () => undefined,
        releaseHold: async () => undefined,
        reverseObligation: async (input: LedgerReverseInput) => ({
          correctionRef: `REV-${input.ledgerRef}`,
        }),
      };
    }

    async function seed(): Promise<void> {
      const profiles = Object.values(U);
      await q(
        `INSERT INTO tenants (id, name, type, slug, country_code, currency, timezone) VALUES
         ($1,'Proof One','school','r23-proof-one','KE','KES','Africa/Nairobi'),
         ($2,'Proof Two','school','r23-proof-two','UG','UGX','Africa/Kampala')
       ON CONFLICT (id) DO NOTHING`,
        [T1, T2],
      );
      // A school (organization + its one school profile) is created in ONE
      // transaction: the school-authorization migration defers a "one school
      // profile" check to commit.
      const client = await admin.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO organizations (id, tenant_id, name, type) VALUES
             ($1,$4,'Proof One S1','school'), ($2,$4,'Proof One S2','school'),
             ($3,$5,'Proof Two S3','school')
           ON CONFLICT (id) DO NOTHING`,
          [S1, S2, S3, T1, T2],
        );
        await client.query(
          `INSERT INTO schools (tenant_id, organization_id, name)
           SELECT v.t, v.o, v.n FROM (VALUES ($1::uuid,$2::uuid,'Proof One S1'),
             ($1::uuid,$3::uuid,'Proof One S2'), ($4::uuid,$5::uuid,'Proof Two S3')) v(t,o,n)
           WHERE NOT EXISTS (SELECT 1 FROM schools s WHERE s.organization_id = v.o)`,
          [T1, S1, S2, T2, S3],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      // profiles.id references the identity provider's auth.users(id): the identity
      // exists first whenever the database carries the baseline's auth schema.
      const hasAuthUsers = Boolean(
        (await q(`SELECT to_regclass('auth.users') IS NOT NULL AS present`))
          .rows[0]?.present,
      );
      for (const user of profiles) {
        const tenant = [U.libT2, U.headT2, U.learnerT2, U.learner2T2].includes(
          user,
        )
          ? T2
          : T1;
        if (hasAuthUsers) {
          await q(
            `INSERT INTO auth.users (id) VALUES ($1) ON CONFLICT DO NOTHING`,
            [user],
          );
        }
        await q(
          `INSERT INTO profiles (id) VALUES ($1) ON CONFLICT DO NOTHING`,
          [user],
        );
        await q(
          `INSERT INTO users (id, tenant_id, email, first_name, last_name)
         VALUES ($1,$2,$3,'Proof','User') ON CONFLICT (id) DO NOTHING`,
          [user, tenant, `${user}@r23.test`],
        );
      }
      await q(`DELETE FROM user_roles WHERE tenant_id = ANY($1::uuid[])`, [
        [T1, T2],
      ]);
      const role = (
        user: string,
        tenant: string,
        org: string | null,
        r: string,
      ) =>
        q(
          `INSERT INTO user_roles (user_id, tenant_id, organization_id, role) VALUES ($1,$2,$3,$4)`,
          [user, tenant, org, r],
        );
      await role(U.lib, T1, S1, 'librarian');
      await role(U.libS2, T1, S2, 'librarian');
      await role(U.head, T1, S1, 'principal');
      await role(U.headS2, T1, S2, 'principal');
      await role(U.dual, T1, S1, 'librarian');
      await role(U.dual, T1, S1, 'principal');
      await role(U.learner, T1, S1, 'student');
      await role(U.learner2, T1, S1, 'student');
      await role(U.learnerS2, T1, S2, 'student');
      await role(U.libT2, T2, null, 'librarian');
      await role(U.headT2, T2, null, 'principal');
      await role(U.learnerT2, T2, null, 'student');
      await role(U.learner2T2, T2, null, 'student');
      await q(`DELETE FROM students WHERE tenant_id = ANY($1::uuid[])`, [
        [T1, T2],
      ]);
      const student = (
        sid: string,
        tenant: string,
        org: string,
        n: number,
        profile: string | null,
      ) =>
        q(
          `INSERT INTO students (id, tenant_id, organization_id, admission_number, first_name, last_name,
           date_of_birth, gender, enrollment_date, profile_id)
         VALUES ($1,$2,$3,$4,'Proof',$5,'2012-01-01','male','2024-01-10',$6)`,
          [sid, tenant, org, `R23-${n}`, `Learner${n}`, profile],
        );
      await student(L[0], T1, S1, 1, U.learner);
      await student(L[1], T1, S1, 2, U.learner2);
      for (const [n, sid] of L.entries())
        if (n > 1) await student(sid, T1, S1, n + 1, null);
      await student(L_S2, T1, S2, 20, U.learnerS2);
      await student(LT2[0], T2, S3, 31, U.learnerT2);
      await student(LT2[1], T2, S3, 32, U.learner2T2);
      for (const [n, sid] of LT2.entries())
        if (n > 1) await student(sid, T2, S3, 31 + n, null);
      await q(`TRUNCATE library_fine_policy_versions`);
      await q(
        `INSERT INTO library_fine_policy_versions (tenant_id, organization_id, policy_version, currency,
         cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by) VALUES
         ($1,$2,$3,'KES',50000,7,'ACCEPT_FOR_REVIEW', now() - interval '30 days',$4),
         ($5,$6,$7,'UGX',500000,7,'REFUSE', now() - interval '30 days',$8)`,
        [T1, S1, POLICY.T1, U.head, T2, S3, POLICY.T2, U.headT2],
      );
    }

    async function resetLibrary(): Promise<void> {
      await q(`TRUNCATE library_custody_transitions, library_loss_versions, library_losses,
      library_fine_appeals, library_fine_obligations, library_loans, library_licences,
      library_copies, library_titles, library_intents, library_backfill_quarantine CASCADE`);
      await q(`DELETE FROM library_reservations WHERE target_kind IS NOT NULL`);
      await q(`DELETE FROM audit_logs WHERE resource_type LIKE 'library_%'`);
    }

    /** Every library row that an operation could change, in one comparable value. */
    async function snapshot(): Promise<unknown> {
      const { rows } = await q(`SELECT jsonb_build_object(
      'titles', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, version, title) ORDER BY id), '[]') FROM library_titles),
      'copies', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, custody_state, version) ORDER BY id), '[]') FROM library_copies),
      'licences', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, version, concurrency_limit) ORDER BY id), '[]') FROM library_licences),
      'moves', (SELECT count(*) FROM library_custody_transitions),
      'loans', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, returned_at) ORDER BY id), '[]') FROM library_loans),
      'reservations', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, status) ORDER BY id), '[]') FROM library_reservations WHERE target_kind IS NOT NULL),
      'losses', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, latest_version, state) ORDER BY id), '[]') FROM library_losses),
      'versions', (SELECT count(*) FROM library_loss_versions),
      'fines', (SELECT coalesce(jsonb_agg(jsonb_build_array(id, state, version) ORDER BY id), '[]') FROM library_fine_obligations),
      'appeals', (SELECT count(*) FROM library_fine_appeals),
      'intents', (SELECT count(*) FROM library_intents)) AS snap`);
      return rows[0].snap;
    }

    beforeAll(async () => {
      const url = ownedDatabaseUrl();
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      // A transaction PostgreSQL aborts as a deadlock victim is re-run once and logged
      // as `retried`; the lock order must make that never happen here.
      jest
        .spyOn(Logger.prototype, 'log')
        .mockImplementation((message: unknown) => {
          if (String(message).includes('"outcome":"retried"')) retried += 1;
        });
      admin = new Pool({ connectionString: url, max: 4 });
      // The backend's own role: BYPASSRLS (so only the explicit predicates isolate),
      // no DELETE and no UPDATE on the append-only tables.
      svcPool = new Pool({
        connectionString: url,
        max: 10,
        options: '-c role=service_role',
      });
      prisma = new PrismaClient({
        adapter: new PrismaPg(svcPool, { schema: 'public' }),
      });
      await seed();
      ledger = makeLedger();
      const circulation = new LibraryCirculationService(
        viewAs<PrismaService>(prisma),
        ledger,
      );
      service = new LibraryService(
        new LibraryBooksService(viewAs<PrismaService>(prisma)),
        circulation,
        new LibraryBorrowingsService(viewAs<PrismaService>(prisma)),
      );
    }, 120_000);

    afterAll(async () => {
      jest.restoreAllMocks();
      await prisma?.$disconnect();
      await svcPool?.end();
      await admin?.end();
    });

    beforeEach(async () => {
      retried = 0;
      await resetLibrary();
    });

    const newTitle = (who = actor(U.lib), extra: object = {}) =>
      service.createTitle(who, {
        intent_id: intent(),
        title: 'Things Fall Apart',
        category: 'fiction',
        ...extra,
      });
    const newCopy = (titleId: string, ident: string, who = actor(U.lib)) =>
      service.registerCopy(who, {
        intent_id: intent(),
        title_id: titleId,
        copy_identifier: ident,
      });
    const lend = (
      copyId: string,
      borrower: string,
      extra: object = {},
      who = actor(U.lib),
    ) =>
      service.commitLoan(who, {
        intent_id: intent(),
        copy_id: copyId,
        borrower_type: 'student',
        borrower_id: borrower,
        due_on: dueOn(),
        ...extra,
      });
    const hold = (
      who: any,
      kind: 'COPY' | 'LICENCE',
      target: string,
      extra: object = {},
    ) =>
      service.reserve(who, {
        intent_id: intent(),
        target_kind: kind,
        target_id: target,
        expires_at: inDays(2),
        ...extra,
      });
    const refusal = async (work: Promise<unknown>): Promise<any> => {
      try {
        await work;
      } catch (error) {
        return error;
      }
      throw new Error('expected a refusal');
    };

    // =========================================================================
    describe('the database contract the migration ships', () => {
      const tables = [
        'library_titles',
        'library_copies',
        'library_licences',
        'library_custody_transitions',
        'library_loans',
        'library_losses',
        'library_loss_versions',
        'library_fine_policy_versions',
        'library_fine_obligations',
        'library_fine_appeals',
        'library_intents',
        'library_backfill_quarantine',
        'library_reservations',
      ];

      it('enables RLS on every table and gives the browser roles no access at all', async () => {
        const { rows } = await q(
          `SELECT relname, relrowsecurity FROM pg_class
         WHERE relnamespace = 'public'::regnamespace AND relname = ANY($1)`,
          [tables],
        );
        expect(rows).toHaveLength(tables.length);
        expect(rows.every((row) => row.relrowsecurity)).toBe(true);
        const privileges = await q(
          `SELECT t AS tbl, r AS role,
           has_table_privilege(r, 'public.' || t, 'SELECT') AS can_select,
           has_table_privilege(r, 'public.' || t, 'INSERT') AS can_insert
         FROM unnest($1::text[]) t, unnest(ARRAY['anon','authenticated']) r
         WHERE t <> 'library_reservations'`,
          [tables],
        );
        expect(
          privileges.rows.filter((row) => row.can_select || row.can_insert),
        ).toEqual([]);
      });

      it('grants service_role exactly the verbs each table needs (no DELETE, no UPDATE on append-only facts)', async () => {
        const verbs = async (table: string) => {
          const { rows } = await q(
            `SELECT v, has_table_privilege('service_role', $1, v) AS granted
           FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) v`,
            [`public.${table}`],
          );
          return rows.filter((row) => row.granted).map((row) => row.v);
        };
        const mutable = [
          'library_titles',
          'library_copies',
          'library_licences',
          'library_loans',
          'library_losses',
          'library_fine_obligations',
          'library_fine_appeals',
        ];
        for (const table of mutable) {
          expect([table, await verbs(table)]).toEqual([
            table,
            ['SELECT', 'INSERT', 'UPDATE'],
          ]);
        }
        // The intent ledger is settle-only: UPDATE is column-level, so the
        // table-level verbs are SELECT and INSERT and only the four settling
        // columns are updatable — never operation, actor_id or digest.
        expect(await verbs('library_intents')).toEqual(['SELECT', 'INSERT']);
        const updatable = async (column: string) =>
          (
            await q(
              `SELECT has_column_privilege('service_role', 'public.library_intents', $1, 'UPDATE') AS granted`,
              [column],
            )
          ).rows[0].granted;
        for (const column of [
          'outcome',
          'result_ref',
          'reason',
          'updated_at',
        ]) {
          expect([column, await updatable(column)]).toEqual([column, true]);
        }
        for (const column of ['operation', 'actor_id', 'digest', 'intent_id']) {
          expect([column, await updatable(column)]).toEqual([column, false]);
        }
        for (const table of [
          'library_custody_transitions',
          'library_loss_versions',
          'library_fine_policy_versions',
        ]) {
          expect([table, await verbs(table)]).toEqual([
            table,
            ['SELECT', 'INSERT'],
          ]);
        }
        expect(await verbs('library_backfill_quarantine')).toEqual(['SELECT']);
        // ... and the role the backend really runs as is refused, not just the catalogue.
        const denied = await refusal(
          svcPool.connect().then(async (client) => {
            try {
              await client.query(
                `UPDATE library_custody_transitions SET reason = 'x'`,
              );
            } finally {
              client.release();
            }
          }),
        );
        expect(String(denied.message)).toMatch(/permission denied/i);
      });

      it('rejects an update of an append-only fact, an assessor who decides, a cross-school child and a second open loan', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'DB-1');
        const loan = await lend(copy.id, L[0]);
        await service.recordReturn(actor(U.lib), loan.id, {
          intent_id: intent(),
        });
        const fails = async (sql: string, values: unknown[] = []) => {
          try {
            await q(sql, values);
          } catch (error) {
            return typeof error === 'object' &&
              error !== null &&
              'code' in error
              ? String(error.code)
              : 'unknown error';
          }
          return 'no error';
        };
        expect(
          await fails(`UPDATE library_custody_transitions SET reason = 'x'`),
        ).toBe('23514');
        // A copy cannot be filed under one school while pointing at another school's title.
        const foreign = await newTitle(actor(U.libS2));
        expect(
          await fails(
            `INSERT INTO library_copies (tenant_id, organization_id, title_id, copy_identifier)
           VALUES ($1,$2,$3,'DB-X')`,
            [T1, S1, foreign.id],
          ),
        ).toBe('23503');
        // At most one open loan per copy, whatever the application does.
        await q(
          `UPDATE library_loans SET returned_at = NULL, returned_by = NULL WHERE id = $1`,
          [loan.id],
        );
        expect(
          await fails(
            `INSERT INTO library_loans (tenant_id, organization_id, copy_id, borrower_type, borrower_id,
             due_on, loaned_by, intent_id) VALUES ($1,$2,$3,'student',$4, current_date + 7,$5,$6)`,
            [T1, S1, copy.id, L[1], U.lib, randomUUID()],
          ),
        ).toBe('23505');
      });
    });

    // =========================================================================
    describe.each([
      [
        'school-bound role rows (ADR-006: user_roles.organization_id set)',
        'one',
      ],
      ['tenant-wide role rows (organization_id NULL)', 'two'],
    ])(
      'every operation, once, for an authorised caller with %s',
      (_label, which) => {
        const ctx =
          which === 'one'
            ? {
                tenant: T1,
                lib: actor(U.lib, T1),
                head: actor(U.head, T1),
                learner: actor(U.learner, T1),
                borrowers: L,
                policy: POLICY.T1,
                currency: 'KES',
                school: S1,
              }
            : {
                tenant: T2,
                lib: actor(U.libT2, T2),
                head: actor(U.headT2, T2),
                learner: actor(U.learnerT2, T2),
                borrowers: LT2,
                policy: POLICY.T2,
                currency: 'UGX',
                school: S3,
              };

        it('catalogue, copies, licences, reservations, loans, losses, fines and appeals all complete', async () => {
          const title = await newTitle(ctx.lib);
          expect(title).toMatchObject({
            organization_id: ctx.school,
            version: 1,
          });
          const revised = await service.reviseTitle(ctx.lib, title.id, {
            intent_id: intent(),
            expected_version: 1,
            title: 'Revised',
          });
          expect(revised).toMatchObject({ version: 2, title: 'Revised' });

          const retireMe = await newCopy(title.id, 'RET-1', ctx.lib);
          const retired = await service.retireCopy(ctx.lib, retireMe.id, {
            intent_id: intent(),
            expected_version: 1,
            reason: 'worn',
          });
          expect(retired).toMatchObject({ custody_state: 'RETIRED' });

          const licence = await service.registerLicence(ctx.lib, {
            intent_id: intent(),
            title_id: title.id,
            entitlement_ref: 'publisher-ref',
            concurrency_limit: 2,
            expires_at: inDays(40),
          });
          expect(
            await service.changeLicence(ctx.lib, licence.id, {
              intent_id: intent(),
              expected_version: 1,
              concurrency_limit: 3,
            }),
          ).toMatchObject({ version: 2, concurrency_limit: 3 });

          const resCopy = await newCopy(title.id, 'RES-1', ctx.lib);
          const reservation = await hold(ctx.learner, 'COPY', resCopy.id);
          expect(reservation).toMatchObject({ status: 'active' });
          await hold(ctx.learner, 'LICENCE', licence.id);
          const page = await service.findReservations(
            ctx.tenant,
            ctx.lib.userId,
            {},
          );
          expect(page.data.length).toBeGreaterThanOrEqual(2);
          expect(page.meta).toMatchObject({ total: 2, hasMore: false });
          expect(
            await service.cancelReservation(
              ctx.learner,
              reservation.id,
              intent(),
            ),
          ).toMatchObject({ status: 'cancelled' });
          const shelf = await service.listTitles(ctx.lib, {});
          expect(shelf.data[0].availability).toMatchObject({
            available: 1,
            retired: 1,
          });

          const loanCopy = await newCopy(title.id, 'LOAN-1', ctx.lib);
          const loan = await lend(loanCopy.id, ctx.borrowers[2], {}, ctx.lib);
          expect(loan).toMatchObject({ returned_at: null });
          const returned = await service.recordReturn(ctx.lib, loan.id, {
            intent_id: intent(),
          });
          expect(returned.returned_at).not.toBeNull();

          const lostCopy = await newCopy(title.id, 'LOSS-1', ctx.lib);
          const loss = await service.recordLoss(ctx.lib, {
            intent_id: intent(),
            copy_id: lostCopy.id,
            kind: 'DAMAGED',
            notes: 'torn',
          });
          expect(
            await service.reviewLoss(ctx.head, loss.id, {
              intent_id: intent(),
              expected_version: 1,
              decision: 'CONFIRM',
              notes: 'seen',
            }),
          ).toMatchObject({ latest_version: 2, state: 'REVIEWED' });

          const fineCopy = await newCopy(title.id, 'FINE-1', ctx.lib);
          const fineLoan = await lend(
            fineCopy.id,
            ctx.borrowers[0],
            {},
            ctx.lib,
          );
          const fine = await service.assessFine(ctx.lib, {
            intent_id: intent(),
            source_kind: 'LOAN',
            source_id: fineLoan.id,
            amount_minor: 3000,
            currency: ctx.currency,
            policy_version: ctx.policy,
          });
          expect(fine).toMatchObject({ state: 'ASSESSED', amount_minor: 3000 });
          await service.fileAppeal(ctx.learner, fine.id, {
            intent_id: intent(),
            reasoning: 'returned on time',
          });
          expect(
            await service.decideAppeal(ctx.head, fine.id, {
              intent_id: intent(),
              decision: 'REVERSE',
              reasoning: 'the desk record agrees',
            }),
          ).toMatchObject({ decision: 'REVERSED' });
          const { rows } = await q(
            `SELECT state FROM library_fine_obligations WHERE id = $1`,
            [fine.id],
          );
          expect(rows[0].state).toBe('REVERSED');
          // The ledger side of the story is journaled with the intent, atomically with the facts.
          const journal = await q(
            `SELECT changes->>'effect' AS effect, status FROM audit_logs
         WHERE action LIKE 'library.ledger.%' AND tenant_id = $1 ORDER BY created_at`,
            [ctx.tenant],
          );
          expect(journal.rows.map((row) => row.effect)).toEqual([
            'POST_OBLIGATION',
            'HOLD_COLLECTION',
            'REVERSE_OBLIGATION',
          ]);
          await expect(
            service.expireReservations(),
          ).resolves.toBeGreaterThanOrEqual(0);
        });
      },
    );

    // =========================================================================
    describe('the legacy catalogue reads work for a school-bound caller', () => {
      it('findAllBooks, getLibraryStats, findBorrowings and findFines no longer fail on a null school arm', async () => {
        await expect(service.findAllBooks(T1, U.lib)).resolves.toEqual({
          success: true,
          data: expect.any(Array),
          meta: expect.objectContaining({ page: 1, hasMore: false }),
        });
        await expect(service.getLibraryStats(T1, U.lib)).resolves.toMatchObject(
          {
            totalTitles: expect.any(Number),
          },
        );
        await expect(service.findBorrowings(T1, U.lib)).resolves.toEqual({
          success: true,
          data: expect.any(Array),
          meta: expect.objectContaining({ page: 1, hasMore: false }),
        });
        await expect(service.findFines(T1, U.lib)).resolves.toEqual({
          success: true,
          data: expect.any(Array),
          meta: expect.objectContaining({ page: 1, hasMore: false }),
        });
      });

      it('documents the root cause on the real client: a null filter on a required column is a validation error', async () => {
        await expect(
          prisma.library_copies.findFirst({
            where: nullOrganization(),
          }),
        ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
        await expect(
          prisma.library_copies.findMany({
            where: {
              AND: [
                {
                  OR: [{ organization_id: { in: [S1] } }, nullOrganization()],
                },
              ],
            },
          }),
        ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
        // The predicate the services use is accepted for both kinds of caller.
        await expect(
          prisma.library_copies.findMany({
            where: libraryRecordScopeWhere({
              tenantWide: false,
              organizationIds: [S1],
            }),
            take: 1,
          }),
        ).resolves.toEqual([]);
        await expect(
          prisma.library_copies.findMany({
            where: libraryRecordScopeWhere({
              tenantWide: true,
              organizationIds: [],
            }),
            take: 1,
          }),
        ).resolves.toEqual([]);
      });
    });

    // =========================================================================
    describe('a sibling school and a foreign tenant get the uniform not-found and change nothing', () => {
      it('on every operation that names a record', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'IDOR-1');
        const heldCopy = await newCopy(title.id, 'IDOR-2');
        const loanCopy = await newCopy(title.id, 'IDOR-3');
        const licence = await service.registerLicence(actor(U.lib), {
          intent_id: intent(),
          title_id: title.id,
          entitlement_ref: 'ref',
          concurrency_limit: 2,
          expires_at: inDays(30),
        });
        const reservation = await hold(actor(U.learner), 'COPY', heldCopy.id);
        const loan = await lend(loanCopy.id, L[1]);
        const loss = await service.recordLoss(actor(U.lib), {
          intent_id: intent(),
          copy_id: copy.id,
          kind: 'DAMAGED',
          notes: 'x',
        });
        const fine = await service.assessFine(actor(U.lib), {
          intent_id: intent(),
          source_kind: 'LOAN',
          source_id: loan.id,
          amount_minor: 1000,
          currency: 'KES',
          policy_version: POLICY.T1,
        });
        const before = await snapshot();

        const siblingLib = actor(U.libS2);
        const siblingHead = actor(U.headS2);
        const siblingLearner = actor(U.learnerS2);
        const foreignLib = actor(U.libT2, T2);
        const foreignHead = actor(U.headT2, T2);
        const foreignLearner = actor(U.learnerT2, T2);
        const attempts: Array<[string, () => Promise<unknown>]> = [];
        for (const [who, head, learner, tag] of [
          [siblingLib, siblingHead, siblingLearner, 'sibling school'],
          [foreignLib, foreignHead, foreignLearner, 'foreign tenant'],
        ] as const) {
          attempts.push(
            [
              `${tag}: revise title`,
              () =>
                service.reviseTitle(who, title.id, {
                  intent_id: intent(),
                  expected_version: 1,
                  title: 'pwn',
                }),
            ],
            [
              `${tag}: register copy on the title`,
              () => newCopy(title.id, 'PWN-1', who),
            ],
            [
              `${tag}: retire copy`,
              () =>
                service.retireCopy(who, copy.id, {
                  intent_id: intent(),
                  expected_version: 1,
                  reason: 'x',
                }),
            ],
            [
              `${tag}: register licence on the title`,
              () =>
                service.registerLicence(who, {
                  intent_id: intent(),
                  title_id: title.id,
                  entitlement_ref: 'r',
                  concurrency_limit: 1,
                  expires_at: inDays(5),
                }),
            ],
            [
              `${tag}: change licence`,
              () =>
                service.changeLicence(who, licence.id, {
                  intent_id: intent(),
                  expected_version: 1,
                  concurrency_limit: 9,
                }),
            ],
            [
              `${tag}: reserve a copy`,
              () =>
                hold(who, 'COPY', copy.id, {
                  borrower_type: 'student',
                  borrower_id: L[2],
                }),
            ],
            [
              `${tag}: reserve a licence`,
              () =>
                hold(who, 'LICENCE', licence.id, {
                  borrower_type: 'student',
                  borrower_id: L[2],
                }),
            ],
            [
              `${tag}: cancel a reservation`,
              () => service.cancelReservation(who, reservation.id, intent()),
            ],
            [`${tag}: lend a copy`, () => lend(copy.id, L[3], {}, who)],
            [
              `${tag}: return a loan`,
              () =>
                service.recordReturn(who, loan.id, {
                  intent_id: intent(),
                }),
            ],
            [
              `${tag}: record a loss`,
              () =>
                service.recordLoss(who, {
                  intent_id: intent(),
                  copy_id: copy.id,
                  kind: 'DAMAGED',
                  notes: 'x',
                }),
            ],
            [
              `${tag}: review a loss`,
              () =>
                service.reviewLoss(head, loss.id, {
                  intent_id: intent(),
                  expected_version: 1,
                  decision: 'CONFIRM',
                  notes: 'x',
                }),
            ],
            [
              `${tag}: assess a fine`,
              () =>
                service.assessFine(who, {
                  intent_id: intent(),
                  source_kind: 'LOAN',
                  source_id: loan.id,
                  amount_minor: 100,
                  currency: 'KES',
                  policy_version: POLICY.T1,
                }),
            ],
            [
              `${tag}: appeal a fine`,
              () =>
                service.fileAppeal(learner, fine.id, {
                  intent_id: intent(),
                  reasoning: 'x',
                }),
            ],
            [
              `${tag}: decide an appeal`,
              () =>
                service.decideAppeal(head, fine.id, {
                  intent_id: intent(),
                  decision: 'REVERSE',
                  reasoning: 'x',
                }),
            ],
          );
        }
        for (const [label, work] of attempts) {
          const error = await refusal(work());
          expect([label, error instanceof NotFoundException]).toEqual([
            label,
            true,
          ]);
        }
        expect(await snapshot()).toEqual(before);
      });

      it('a borrower of another school cannot be lent a copy, and a lend names no existence of either', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'B-1');
        const before = await snapshot();
        expect(await refusal(lend(copy.id, L_S2))).toBeInstanceOf(
          NotFoundException,
        );
        expect(await refusal(lend(copy.id, LT2[0]))).toBeInstanceOf(
          NotFoundException,
        );
        expect(await snapshot()).toEqual(before);
      });
    });

    // =========================================================================
    describe('races are decided by the database', () => {
      it('parallel checkout of one copy: exactly one loan and four retained conflicts, in a 20-round stress loop (5 terminals)', async () => {
        const title = await newTitle();
        let bad = 0;
        for (let round = 0; round < 20; round += 1) {
          const copy = await newCopy(title.id, `RACE-${round}`);
          const settled = await Promise.allSettled(
            L.slice(0, 5).map((borrower) => lend(copy.id, borrower)),
          );
          const { rows } = await q(
            `SELECT
             (SELECT count(*)::int FROM library_loans WHERE copy_id = $1 AND returned_at IS NULL) AS loans,
             (SELECT count(*)::int FROM library_custody_transitions WHERE target_id = $1 AND event = 'LOAN' AND outcome = 'COMMITTED') AS committed,
             (SELECT count(*)::int FROM library_custody_transitions WHERE target_id = $1 AND outcome = 'CONFLICTED') AS conflicted`,
            [copy.id],
          );
          const wins = settled.filter((r) => r.status === 'fulfilled').length;
          if (
            rows[0].loans !== 1 ||
            rows[0].committed !== 1 ||
            rows[0].conflicted !== 4 ||
            wins !== 1
          ) {
            bad += 1;
          }
        }
        expect(bad).toBe(0);
      });

      it('parallel replays of one intent return one loan identity', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'RACE-R');
        const body = {
          intent_id: intent(),
          copy_id: copy.id,
          borrower_type: 'student' as const,
          borrower_id: L[0],
          due_on: dueOn(),
        };
        const settled = await Promise.allSettled(
          [1, 2, 3, 4, 5, 6].map(() => service.commitLoan(actor(U.lib), body)),
        );
        expect(settled.every((r) => r.status === 'fulfilled')).toBe(true);
        expect(
          new Set(
            settled.flatMap((r) =>
              r.status === 'fulfilled' ? [r.value.id] : [],
            ),
          ).size,
        ).toBe(1);
        const { rows } = await q(
          `SELECT count(*)::int AS n FROM library_loans WHERE copy_id = $1`,
          [copy.id],
        );
        expect(rows[0].n).toBe(1);
      });

      it('the last copy and the last licence seat each go to exactly one claimant', async () => {
        const title = await newTitle();
        for (let round = 0; round < 10; round += 1) {
          const copy = await newCopy(title.id, `LAST-${round}`);
          const settled = await Promise.allSettled([
            hold(actor(U.learner), 'COPY', copy.id, { expected_version: 1 }),
            hold(actor(U.learner2), 'COPY', copy.id, { expected_version: 1 }),
          ]);
          expect(tally(settled)).toEqual({
            OK: 1,
            'ConflictException:LIBRARY.CUSTODY.COPY_UNAVAILABLE': 1,
          });
        }
        const licence = await service.registerLicence(actor(U.lib), {
          intent_id: intent(),
          title_id: title.id,
          entitlement_ref: 'ref',
          concurrency_limit: 1,
          expires_at: inDays(30),
        });
        const seats = await Promise.allSettled([
          hold(actor(U.learner), 'LICENCE', licence.id, {
            expected_version: 1,
          }),
          hold(actor(U.learner2), 'LICENCE', licence.id, {
            expected_version: 1,
          }),
          hold(actor(U.lib), 'LICENCE', licence.id, {
            expected_version: 1,
            borrower_type: 'student',
            borrower_id: L[2],
          }),
        ]);
        expect(tally(seats).OK).toBe(1);
        const { rows } = await q(
          `SELECT count(*)::int AS n FROM library_reservations WHERE target_id = $1 AND status = 'active'`,
          [licence.id],
        );
        expect(rows[0].n).toBe(1);
      });

      it('a double return from four terminals releases the copy once', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'RET-DUP');
        const loan = await lend(copy.id, L[0]);
        const settled = await Promise.allSettled(
          [1, 2, 3, 4].map(() =>
            service.recordReturn(actor(U.lib), loan.id, {
              intent_id: intent(),
            }),
          ),
        );
        expect(settled.every((r) => r.status === 'fulfilled')).toBe(true);
        const { rows } = await q(
          `SELECT count(*)::int AS n FROM library_custody_transitions
         WHERE target_id = $1 AND event = 'RETURN' AND outcome = 'COMMITTED'`,
          [copy.id],
        );
        expect(rows[0].n).toBe(1);
        expect(
          settled.filter(
            (r) => r.status === 'fulfilled' && r.value.duplicate === true,
          ),
        ).toHaveLength(3);
      });

      it('a cancel racing the loan of the same hold never deadlocks and leaves one consistent state (60 rounds)', async () => {
        const title = await newTitle();
        const states: Record<string, number> = {};
        for (let round = 0; round < 60; round += 1) {
          const copy = await newCopy(title.id, `CL-${round}`);
          const reservation = await hold(actor(U.learner), 'COPY', copy.id);
          const settled = await Promise.allSettled([
            service.cancelReservation(
              actor(U.learner),
              reservation.id,
              intent(),
            ),
            lend(copy.id, L[0], { reservation_id: reservation.id }),
          ]);
          // No raw database error ever reaches the caller; the only refusals are the
          // loan's own (the hold was cancelled first).
          for (const r of settled) {
            if (r.status === 'rejected') {
              expect(r.reason).toBeInstanceOf(GoneException);
            }
          }
          const { rows } = await q(
            `SELECT c.custody_state, r.status,
             (SELECT count(*)::int FROM library_loans l WHERE l.copy_id = c.id AND l.returned_at IS NULL) AS open_loans
           FROM library_copies c, library_reservations r WHERE c.id = $1 AND r.id = $2`,
            [copy.id, reservation.id],
          );
          const key = `${rows[0].custody_state}/${rows[0].status}/${rows[0].open_loans}`;
          states[key] = (states[key] ?? 0) + 1;
        }
        for (const key of Object.keys(states)) {
          expect(['AVAILABLE/cancelled/0', 'ON_LOAN/fulfilled/1']).toContain(
            key,
          );
        }
        // The reservation -> copy lock order means the database never had to break
        // a deadlock, so the one-shot retry never ran either.
        expect(retried).toBe(0);
      });

      it('PostgreSQL really reports a broken deadlock in the shape the retry recognises', async () => {
        await q(
          `CREATE TABLE IF NOT EXISTS r23_deadlock_probe (id int PRIMARY KEY, v int)`,
        );
        await q(`GRANT ALL ON r23_deadlock_probe TO service_role`);
        await q(`TRUNCATE r23_deadlock_probe`);
        await q(`INSERT INTO r23_deadlock_probe VALUES (1,0),(2,0)`);
        try {
          const crossing = (first: number, second: number) =>
            prisma.$transaction(async (tx) => {
              await tx.$executeRawUnsafe(
                `UPDATE r23_deadlock_probe SET v = v + 1 WHERE id = ${first}`,
              );
              await sleep(300);
              await tx.$executeRawUnsafe(
                `UPDATE r23_deadlock_probe SET v = v + 1 WHERE id = ${second}`,
              );
            });
          const settled = await Promise.allSettled([
            crossing(1, 2),
            crossing(2, 1),
          ]);
          const victims = settled.filter(
            (r) => r.status === 'rejected',
          ) as PromiseRejectedResult[];
          expect(victims).toHaveLength(1);
          expect(pgSqlState(victims[0].reason)).toBe('40P01');
          expect(isTransientTransactionConflict(victims[0].reason)).toBe(true);
        } finally {
          await q(`DROP TABLE IF EXISTS r23_deadlock_probe`);
        }
      });
    });

    // =========================================================================
    describe('an expired hold frees the copy without waiting for a sweep', () => {
      it('lends it to another borrower, shows it available, and the sweep then releases nothing twice', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'EXP-1');
        const reservation = await hold(actor(U.learner), 'COPY', copy.id, {
          expires_at: new Date(Date.now() + 1500).toISOString(),
        });
        await sleep(1900); // the hold has lapsed; no sweep has run
        const shelf = await service.listTitles(actor(U.lib), {});
        expect(shelf.data[0].availability).toMatchObject({
          available: 1,
          reserved: 0,
        });
        // Read-only: nothing was released by looking.
        expect(
          (
            await q(`SELECT custody_state FROM library_copies WHERE id = $1`, [
              copy.id,
            ])
          ).rows[0].custody_state,
        ).toBe('RESERVED');

        const stale = await refusal(
          lend(copy.id, L[0], { reservation_id: reservation.id }),
        );
        expect(stale).toBeInstanceOf(GoneException);
        await expect(lend(copy.id, L[1])).resolves.toMatchObject({
          copy_id: copy.id,
        });
        const { rows } = await q(
          `SELECT r.status, c.custody_state FROM library_reservations r, library_copies c
         WHERE r.id = $1 AND c.id = $2`,
          [reservation.id, copy.id],
        );
        expect(rows[0]).toEqual({
          status: 'expired',
          custody_state: 'ON_LOAN',
        });
        await expect(service.expireReservations()).resolves.toBe(0);
      });

      it('the sweep releases holds across tenants in bounded batches and is idempotent', async () => {
        const t1 = await newTitle();
        const t2 = await newTitle(actor(U.libT2, T2));
        const copies = [] as string[];
        for (let n = 0; n < 3; n += 1) {
          const c1 = await newCopy(t1.id, `SW-${n}`);
          copies.push(c1.id);
          await hold(actor(U.learner), 'COPY', c1.id, {
            expires_at: new Date(Date.now() + 1200).toISOString(),
          });
        }
        const c2 = await newCopy(t2.id, 'SW-T2', actor(U.libT2, T2));
        copies.push(c2.id);
        await hold(actor(U.learnerT2, T2), 'COPY', c2.id, {
          expires_at: new Date(Date.now() + 1200).toISOString(),
        });
        await sleep(1500);
        const first = await service.expireReservations(undefined, 2);
        const second = await service.expireReservations(undefined, 2);
        const third = await service.expireReservations(undefined, 2);
        expect(first + second + third).toBe(4);
        expect(await service.expireReservations()).toBe(0);
        const { rows } = await q(
          `SELECT count(*)::int AS available FROM library_copies WHERE id = ANY($1) AND custody_state = 'AVAILABLE'`,
          [copies],
        );
        expect(rows[0].available).toBe(4);
        const released = await q(
          `SELECT count(*)::int AS n FROM library_custody_transitions WHERE event = 'RELEASE' AND outcome = 'COMMITTED'`,
        );
        expect(released.rows[0].n).toBe(4);
      });
    });

    // =========================================================================
    describe('custody follows a corrected loss', () => {
      it('restores a shelf copy, accepts the CORRECTION event, and keeps both versions', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'LOSS-C');
        const loss = await service.recordLoss(actor(U.lib), {
          intent_id: intent(),
          copy_id: copy.id,
          kind: 'LOST',
          notes: 'missing',
        });
        expect(
          (
            await q(`SELECT custody_state FROM library_copies WHERE id = $1`, [
              copy.id,
            ])
          ).rows[0].custody_state,
        ).toBe('LOST');
        await service.reviewLoss(actor(U.head), loss.id, {
          intent_id: intent(),
          expected_version: 1,
          decision: 'CORRECT',
          corrected_kind: 'DAMAGED',
          notes: 'found on the shelf',
        });
        const { rows } = await q(
          `SELECT custody_state FROM library_copies WHERE id = $1`,
          [copy.id],
        );
        expect(rows[0].custody_state).toBe('AVAILABLE');
        expect(
          (
            await q(
              `SELECT event FROM library_custody_transitions WHERE target_id = $1 AND outcome = 'COMMITTED' ORDER BY resulting_version`,
              [copy.id],
            )
          ).rows.map((row) => row.event),
        ).toEqual(['REGISTER', 'LOSS', 'CORRECTION']);
        expect(
          (
            await q(
              `SELECT count(*)::int AS n FROM library_loss_versions WHERE loss_id = $1`,
              [loss.id],
            )
          ).rows[0].n,
        ).toBe(2);
      });
    });

    // =========================================================================
    describe('the finance-ledger journal and the capability gate on the real database', () => {
      it('answers an unavailable ledger with a clean 503 and leaves no obligation, intent or pending debt behind', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'LED-1');
        const loan = await lend(copy.id, L[0]);
        const closed = new LibraryService(
          new LibraryBooksService(viewAs<PrismaService>(prisma)),
          new LibraryCirculationService(viewAs<PrismaService>(prisma)),
          new LibraryBorrowingsService(viewAs<PrismaService>(prisma)),
        );
        const refused = await refusal(
          closed.assessFine(actor(U.lib), {
            intent_id: intent(),
            source_kind: 'LOAN',
            source_id: loan.id,
            amount_minor: 100,
            currency: 'KES',
            policy_version: POLICY.T1,
          }),
        );
        expect(refused).toBeInstanceOf(ServiceUnavailableException);
        expect(
          (await q(`SELECT count(*)::int AS n FROM library_fine_obligations`))
            .rows[0].n,
        ).toBe(0);
        // The effect that was about to be sent is on record as refused, not pending.
        const journal = await q(
          `SELECT status FROM audit_logs WHERE action LIKE 'library.ledger.%' ORDER BY created_at`,
        );
        expect(journal.rows.map((row) => row.status)).toEqual([
          'pending',
          'refused',
        ]);
      });

      describe('an unknown ledger outcome and a withdrawn borrower (real jsonb, row locks)', () => {
        const fineFor = (loanId: string, intentId: string, amount: number) =>
          service.assessFine(
            actor(U.lib),
            Object.assign(new AssessLibraryFineDto(), {
              intent_id: intentId,
              source_kind: 'LOAN' as const,
              source_id: loanId,
              amount_minor: amount,
              currency: 'KES',
              policy_version: POLICY.T1,
            }),
          );
        const obligations = async () =>
          (await q(`SELECT count(*)::int AS n FROM library_fine_obligations`))
            .rows[0].n;
        const loanOnL0 = async () => {
          const title = await newTitle();
          const copy = await newCopy(title.id, `UNK-${randomUUID()}`);
          return lend(copy.id, L[0]);
        };
        const realPost = () => ledger.postObligation;
        const loseOnce = () => {
          const original = realPost();
          let lost = false;
          ledger.postObligation = async (
            input: Parameters<typeof original>[0],
          ) => {
            const answer = await original(input);
            if (!lost) {
              lost = true;
              throw new Error('socket hang up');
            }
            return answer;
          };
          return () => {
            ledger.postObligation = original;
          };
        };

        it('refuses changed content under an intent whose first effect has an unknown outcome', async () => {
          const loan = await loanOnL0();
          const restore = loseOnce();
          const intentId = intent();
          try {
            await refusal(fineFor(loan.id, intentId, 1000));
            const changed = await refusal(fineFor(loan.id, intentId, 2000));
            expect(changed.getResponse()).toMatchObject({
              code: 'LIBRARY.INTENT.REUSED',
            });
            expect(await obligations()).toBe(0);
            const same = await fineFor(loan.id, intentId, 1000);
            expect(same).toMatchObject({ amount_minor: 1000 });
          } finally {
            restore();
          }
        });

        it('keeps the unresolved amount reserved against the cap until the original intent converges', async () => {
          const loan = await loanOnL0();
          const restore = loseOnce();
          const lost = intent();
          try {
            await refusal(fineFor(loan.id, lost, 30000));
            const other = await refusal(fineFor(loan.id, intent(), 30000));
            expect(other.getResponse()).toMatchObject({
              code: 'LIBRARY.FINE.NO_HEADROOM',
            });
            await expect(fineFor(loan.id, lost, 30000)).resolves.toMatchObject({
              amount_minor: 30000,
            });
            expect(await obligations()).toBe(1);
          } finally {
            restore();
          }
        });

        it('serialises an assessment behind a withdrawal that holds the borrower row and then refuses it', async () => {
          const loan = await loanOnL0();
          const posted = jest.fn();
          const original = realPost();
          ledger.postObligation = async (
            input: Parameters<typeof original>[0],
          ) => {
            posted();
            return original(input);
          };
          const holder = await admin.connect();
          try {
            await holder.query('BEGIN');
            await holder.query(
              `UPDATE students SET deleted_at = now() WHERE id = $1`,
              [L[0]],
            );
            // The pre-flight sees the committed (live) row; only the lock inside the
            // transaction can notice the withdrawal.
            const pending = refusal(fineFor(loan.id, intent(), 1000));
            for (let waited = 0; waited < 100; waited += 1) {
              const blocked = await q(
                `SELECT 1 FROM pg_stat_activity
                  WHERE wait_event_type = 'Lock' AND query ILIKE '%public.students%FOR UPDATE%'`,
              );
              if (blocked.rowCount) break;
              await new Promise((resolve) => setTimeout(resolve, 50));
            }
            await holder.query('COMMIT');
            const refused = await pending;
            expect(refused.getResponse()).toMatchObject({
              code: 'LIBRARY.FINE.SCOPE_MISMATCH',
            });
            expect(posted).not.toHaveBeenCalled();
            expect(await obligations()).toBe(0);
          } finally {
            await holder.query('ROLLBACK').catch(() => undefined);
            holder.release();
            ledger.postObligation = original;
            await q(`UPDATE students SET deleted_at = NULL WHERE id = $1`, [
              L[0],
            ]);
          }
        });
      });

      it('refuses a role without the capability before any data is read', async () => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'CAP-1');
        expect(
          await refusal(lend(copy.id, L[0], {}, actor(U.learner))),
        ).toBeInstanceOf(ForbiddenException);
        expect(
          await refusal(
            service.assessFine(actor(U.head), {
              intent_id: intent(),
              source_kind: 'LOAN',
              source_id: randomUUID(),
              amount_minor: 1,
              currency: 'KES',
              policy_version: POLICY.T1,
            }),
          ),
        ).toBeInstanceOf(ForbiddenException);
      });
    });
  },
);
