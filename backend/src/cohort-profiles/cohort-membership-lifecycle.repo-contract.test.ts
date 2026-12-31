/**
 * Feature 08 FR-011 on real persistence: two tenants, the committed migration
 * chain in PGlite, the real PrismaService, services and readers.
 */
import { randomUUID } from 'node:crypto';
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import {
  CohortMembershipDraftPageView,
  CohortMembershipVersionPageView,
} from './dto/cohort-profiles-membership-response.dto';
import type {
  CohortProfilesMembershipDraftDto,
  CohortProfilesMembershipPublishDto,
} from './dto/cohort-profiles-membership.dto';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { CohortMembershipLifecycleService } from './cohort-membership-lifecycle.service';
import type { CohortProfileLifecycleAuthorityPort } from './cohort-profile-lifecycle.port';
import {
  findActiveCohortKey,
  listCohortMembers,
} from './release-control-read.helper';
import {
  readerSurvivingRaisedStatements,
  reconnect,
  startCohortLifecycleDb,
} from './testing/cohort-lifecycle-db.spec-helper';

const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const STRANGER = randomUUID();
const A = randomUUID();
const B = randomUUID();

const named = (person: string) => person === DRAFTER || person === APPROVER;
const authority: CohortProfileLifecycleAuthorityPort = {
  isNamedDrafter: (_s, family, person) =>
    Promise.resolve(family === 'release.cohort_membership' && named(person)),
  isNamedApprover: (_s, family, person) =>
    Promise.resolve(family === 'release.cohort_membership' && named(person)),
  verifyChangeReceipt: (change, ref) =>
    Promise.resolve(ref === `signed:${change.draft_id}`),
};

describe('FR-011 cohort membership lifecycle on the migrated database', () => {
  let db: ReleaseAuthorityDb;
  let members: CohortMembershipLifecycleService;

  beforeAll(async () => {
    db = await startCohortLifecycleDb();
    members = new CohortMembershipLifecycleService(db.prisma, authority, {
      hasFreshElevation: () => Promise.resolve(true),
    });
    for (const [id, slug] of [
      [A, 'school-a'],
      [B, 'school-b'],
    ]) {
      await db.prisma.tenants.create({
        data: { id, name: slug, slug, type: 'school', country_code: 'KE' },
      });
    }
  }, 240_000);
  afterAll(async () => {
    await db?.stop();
  });

  const draft = (
    tenant: string,
    cohort: string,
    status: CohortProfilesMembershipDraftDto['status'] = 'ACTIVE',
  ) =>
    members.draft(DRAFTER, {
      intent_id: randomUUID(),
      tenant_id: tenant,
      cohort_key: cohort,
      status,
      reason: 'cohort review',
    });

  const publish = (
    drafted: { id: string; tenant_id: string },
    extra: Partial<CohortProfilesMembershipPublishDto> = {},
  ) =>
    members.publish(APPROVER, drafted.id, {
      intent_id: randomUUID(),
      tenant_id: drafted.tenant_id,
      receipt_ref: `signed:${drafted.id}`,
      ...extra,
    });

  const legacy = (tenant: string, cohort: string) =>
    db.prisma.cohort_members.create({
      data: { tenant_id: tenant, cohort_key: cohort, status: 'ACTIVE' },
    });

  const sql = (text: string) => db.prisma.$executeRawUnsafe(text);
  const cohortOf = (tenant: string) => findActiveCohortKey(db.prisma, tenant);

  // Order matters below: tenant B only ever holds its own legacy row.
  it('reads the legacy row while no version is in force', async () => {
    await legacy(B, 'coh.b-legacy');
    expect(await cohortOf(B)).toBe('coh.b-legacy');
    expect(await cohortOf(A)).toBeNull();
  });

  it('publishes, supersedes and reads each tenant only', async () => {
    const first = await publish(await draft(A, 'coh.one'));
    expect(first.version).toBe(1);
    expect(await cohortOf(A)).toBe('coh.one');
    expect(await cohortOf(B)).toBe('coh.b-legacy');
    const second = await publish(await draft(A, 'coh.one', 'REMOVED'));
    expect(second.version).toBe(2);
    expect(await cohortOf(A)).toBeNull();
    expect(await cohortOf(B)).toBe('coh.b-legacy');
  });

  it('overrides a legacy row only once a version is in force', async () => {
    await legacy(A, 'coh.old');
    expect(await cohortOf(A)).toBe('coh.old');
    await draft(A, 'coh.old', 'REMOVED');
    expect(await cohortOf(A)).toBe('coh.old');
    await publish(await draft(A, 'coh.old', 'REMOVED'), {
      effective_from: '2999-01-01T00:00:00.000Z',
    });
    expect(await cohortOf(A)).toBe('coh.old');
    const d = await draft(A, 'coh.old', 'REMOVED');
    await publish(d);
    expect(await cohortOf(A)).toBeNull();
    // The legacy row itself is untouched.
    expect(
      await db.prisma.cohort_members.findFirst({
        where: { tenant_id: A, cohort_key: 'coh.old' },
        select: { status: true },
      }),
    ).toEqual({ status: 'ACTIVE' });
  });

  it('refuses the drafter, a stranger and an unverified receipt', async () => {
    const { id } = await draft(A, 'coh.refuse');
    const by = (actor: string, receipt_ref = `signed:${id}`) =>
      members.publish(actor, id, {
        intent_id: randomUUID(),
        tenant_id: A,
        receipt_ref,
      });
    await expect(by(DRAFTER)).rejects.toMatchObject({
      code: 'RELEASE.TRANSITION.NOT_PERMITTED',
    });
    await expect(by(STRANGER)).rejects.toMatchObject({
      code: 'PROFILE.CAPABILITY.NOT_GRANTED',
    });
    await expect(by(APPROVER, 'forged')).rejects.toMatchObject({
      code: 'RELEASE.TRANSITION.NOT_PERMITTED',
    });
    expect(
      await db.prisma.cohort_membership_versions.count({
        where: { tenant_id: A, cohort_key: 'coh.refuse' },
      }),
    ).toBe(0);
  });

  it('refuses a stale base, a second publication and an unknown tenant', async () => {
    const older = await draft(A, 'coh.stale');
    const newer = await draft(A, 'coh.stale');
    await publish(newer);
    const conflict = { code: 'RELEASE.TRANSITION.CONFLICT' };
    await expect(publish(older)).rejects.toMatchObject(conflict);
    await expect(publish(newer)).rejects.toMatchObject(conflict);
    await expect(draft(randomUUID(), 'coh.stale')).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    await reconnect(db);
  });

  it('applies a replayed write once', async () => {
    const dto: CohortProfilesMembershipDraftDto = {
      intent_id: randomUUID(),
      tenant_id: A,
      cohort_key: 'coh.replay',
      status: 'ACTIVE',
      reason: 'cohort review',
    };
    const a = await members.draft(DRAFTER, dto);
    expect((await members.draft(DRAFTER, dto)).id).toBe(a.id);
    const body = {
      intent_id: randomUUID(),
      tenant_id: A,
      receipt_ref: `signed:${a.id}`,
    };
    const one = await members.publish(APPROVER, a.id, body);
    expect((await members.publish(APPROVER, a.id, body)).id).toBe(one.id);
  });

  it('writes nothing for a request naming another tenant', async () => {
    const { id } = await draft(A, 'coh.cross');
    await expect(publish({ id, tenant_id: B })).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    expect(
      await db.prisma.cohort_membership_versions.count({
        where: { tenant_id: { in: [A, B] }, cohort_key: 'coh.cross' },
      }),
    ).toBe(0);
  });

  it('lists one tenant only, by keyset', async () => {
    await publish(await draft(B, 'coh.b-only'));
    await publish(await draft(B, 'coh.b-only', 'REMOVED'));
    const one = await members.listVersions(APPROVER, {
      tenant_id: B,
      limit: 1,
    });
    const two = await members.listVersions(APPROVER, {
      tenant_id: B,
      limit: 1,
      cursor: one.next_cursor!,
    });
    expect(
      [...one.items, ...two.items].map((i) => [i.tenant_id, i.version]),
    ).toEqual([
      [B, 2],
      [B, 1],
    ]);
    expect(two.next_cursor).toBeNull();
    const drafts = await members.listDrafts(APPROVER, { tenant_id: B });
    expect(drafts.items.map((d) => d.tenant_id)).toEqual([B, B]);
    // The response projection drops nothing a stored row carries.
    expect(
      undeclaredResponseKeys(CohortMembershipDraftPageView, drafts),
    ).toEqual([]);
    expect(
      undeclaredResponseKeys(CohortMembershipVersionPageView, one),
    ).toEqual([]);
  });

  it('numbers and lists the same cohort separately per tenant', async () => {
    const other = await publish(await draft(B, 'coh.one'));
    expect(other.version).toBe(1);
    await legacy(B, 'coh.old');
    const page = await listCohortMembers(db.prisma, { limit: 100 });
    const statuses = (tenant: string, cohort: string) =>
      page.items
        .filter((m) => m.tenant_id === tenant && m.cohort_key === cohort)
        .map((m) => m.status);
    expect(statuses(A, 'coh.one')).toEqual(['REMOVED']);
    expect(statuses(B, 'coh.one')).toEqual(['ACTIVE']);
    expect(statuses(B, 'coh.old')).toEqual(['ACTIVE']);
  });

  it('shows the version in force on the control membership list', async () => {
    const all: { tenant_id: string; cohort_key: string; status: string }[] = [];
    let cursor: string | undefined;
    do {
      const page = await listCohortMembers(db.prisma, { cursor, limit: 2 });
      expect(page.items.length).toBeLessThanOrEqual(2);
      all.push(...page.items);
      cursor = page.next_cursor ?? undefined;
    } while (cursor);
    const row = (tenant: string, cohort: string) =>
      all.filter((m) => m.tenant_id === tenant && m.cohort_key === cohort);
    expect(row(A, 'coh.old').map((m) => m.status)).toEqual(['REMOVED']);
    expect(row(B, 'coh.b-legacy').map((m) => m.status)).toEqual(['ACTIVE']);
    expect(row(B, 'coh.b-only').map((m) => m.status)).toEqual(['REMOVED']);
    expect(row(A, 'coh.refuse')).toEqual([]);
  });

  it('refuses in the database what the service refuses', async () => {
    const { id } = await draft(A, 'coh.db');
    const insert = (tenant: string, approver: string) =>
      sql(`INSERT INTO public.cohort_membership_versions
        (draft_id, tenant_id, cohort_key, status, version, effective_from, receipt_ref, drafted_by, approved_by, intent_id, request_digest)
        VALUES ('${id}', '${tenant}', 'coh.db', 'ACTIVE', 1, now(), 'r', '${DRAFTER}', '${approver}', '${randomUUID()}', repeat('a', 64))`);
    await expect(insert(A, DRAFTER)).rejects.toThrow(
      /cohort_membership_versions_two_people/,
    );
    await reconnect(db);
    await expect(insert(B, APPROVER)).rejects.toThrow(
      /cohort_membership_versions_draft_fk/,
    );
    await reconnect(db);
  });

  it('reads cohort_members alone while the version table is not applied', async () => {
    const move = async (from: string, to: string) => {
      await sql(`ALTER TABLE public.${from} RENAME TO ${to}`);
    };
    await move('cohort_membership_versions', 'cohort_versions_away');
    try {
      // Each reader meets the missing table and reads on inside one call.
      const reader = await readerSurvivingRaisedStatements(db);
      // coh.old is REMOVED by a version; without the table the row decides.
      const page = await listCohortMembers(reader, { limit: 100 });
      const old = page.items.find(
        (m) => m.tenant_id === A && m.cohort_key === 'coh.old',
      );
      expect(old?.status).toBe('ACTIVE');
      expect(await findActiveCohortKey(reader, A)).toBe('coh.old');
    } finally {
      await move('cohort_versions_away', 'cohort_membership_versions');
    }
  });

  it.each(['cohort_membership_drafts', 'cohort_membership_versions'])(
    'keeps %s append-only, row secured and closed to client roles',
    async (table) => {
      for (const statement of [
        `UPDATE public.${table} SET cohort_key = 'x'`,
        `DELETE FROM public.${table}`,
        `TRUNCATE public.${table} CASCADE`,
      ]) {
        await expect(sql(statement)).rejects.toThrow(/append-only/);
        await reconnect(db);
      }
      const [state] = await db.prisma.$queryRawUnsafe<
        { rls: boolean; grants: number }[]
      >(`SELECT c.relrowsecurity AS rls,
          (SELECT count(*)::int FROM information_schema.role_table_grants g
            WHERE g.table_schema = 'public' AND g.table_name = '${table}'
              AND g.grantee IN ('anon', 'authenticated', 'PUBLIC')) AS grants
        FROM pg_class c WHERE c.oid = 'public.${table}'::regclass`);
      expect(state).toEqual({ rls: true, grants: 0 });
    },
  );
});
