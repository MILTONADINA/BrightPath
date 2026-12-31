/**
 * Feature 08 FR-010 on real persistence: the committed migration chain in
 * PGlite, the real PrismaService, the real services and readers.
 */
import { randomUUID } from 'node:crypto';
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import {
  ProfileCellDraftPageView,
  ProfileCellPublicationPageView,
} from './dto/cohort-profiles-cells-response.dto';
import type {
  CohortProfilesCellDraftDto,
  CohortProfilesCellDto,
  CohortProfilesCellPublishDto,
} from './dto/cohort-profiles-cells.dto';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import type { CohortProfileLifecycleAuthorityPort } from './cohort-profile-lifecycle.port';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';
import { ProfileClaimsService } from './profile-claims.service';
import {
  reconnect,
  startCohortLifecycleDb,
} from './testing/cohort-lifecycle-db.spec-helper';

const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const STRANGER = randomUUID();

const authority: CohortProfileLifecycleAuthorityPort = {
  isNamedDrafter: (_scope, family, person) =>
    Promise.resolve(
      family === 'release.profile_cells' &&
        (person === DRAFTER || person === APPROVER),
    ),
  isNamedApprover: (_scope, family, person) =>
    Promise.resolve(
      family === 'release.profile_cells' &&
        (person === APPROVER || person === DRAFTER),
    ),
  verifyChangeReceipt: () => Promise.resolve(false),
};

type CellStatus = CohortProfilesCellDto['status'];

const person = (principalId: string) => ({
  principalId,
  sessionId: 's-1',
  impersonated: false,
});

const operator = {
  isPlatformOperator: () => Promise.resolve(true),
  hasFreshStepUp: () => Promise.resolve(true),
};

const cell = (subject: string, status: CellStatus): CohortProfilesCellDto => ({
  dimension: 'locale',
  subject,
  label: `Language ${subject}`,
  status,
  evidence_ref: status === 'EVIDENCED' ? `evidence/${subject}` : undefined,
});

describe('FR-010 profile cell lifecycle on the migrated database', () => {
  let db: ReleaseAuthorityDb;
  let cells: ProfileCellLifecycleService;

  beforeAll(async () => {
    db = await startCohortLifecycleDb();
    cells = new ProfileCellLifecycleService(db.prisma, authority, operator);
  }, 240_000);
  afterAll(async () => {
    await db?.stop();
  });

  const draft = (profileKey: string, status: CellStatus = 'EVIDENCED') =>
    cells.draft(person(DRAFTER), {
      intent_id: randomUUID(),
      profile_key: profileKey,
      reason: 'evidence review',
      cells: [cell('en', status)],
    });

  const publish = (
    draftId: string,
    extra: Partial<CohortProfilesCellPublishDto> = {},
  ) =>
    cells.publish(person(APPROVER), draftId, {
      intent_id: randomUUID(),
      ...extra,
    });

  const sql = (text: string) => db.prisma.$executeRawUnsafe(text);

  it('publishes a draft as the next version and supersedes it without touching it', async () => {
    const first = await publish((await draft('p.super')).id);
    const second = await publish((await draft('p.super', 'UNAVAILABLE')).id);
    expect([first.profile_version, second.profile_version]).toEqual([1, 2]);
    expect(second.supersedes_version).toBe(1);
    const stored = await db.prisma.profile_cells.findMany({
      where: { profile_key: 'p.super' },
      orderBy: { profile_version: 'asc' },
      select: { profile_version: true, status: true },
      take: 10,
    });
    expect(stored).toEqual([
      { profile_version: 1, status: 'EVIDENCED' },
      { profile_version: 2, status: 'UNAVAILABLE' },
    ]);
  });

  it('refuses the drafter as publisher in the service and in the database', async () => {
    const { id } = await draft('p.self');
    await expect(
      cells.publish(person(DRAFTER), id, { intent_id: randomUUID() }),
    ).rejects.toMatchObject({ code: 'RELEASE.TRANSITION.NOT_PERMITTED' });
    await expect(
      sql(`INSERT INTO public.profile_cell_publications
        (draft_id, profile_key, profile_version, effective_from, drafted_by, approved_by, intent_id, request_digest)
        VALUES ('${id}', 'p.self', 1, now(), '${DRAFTER}', '${DRAFTER}', 'self', repeat('a', 64))`),
    ).rejects.toThrow(/profile_cell_publications_two_people/);
    await reconnect(db);
  });

  it('refuses a person nobody named', async () => {
    const { id } = await draft('p.stranger');
    await expect(
      cells.publish(person(STRANGER), id, { intent_id: randomUUID() }),
    ).rejects.toMatchObject({ code: 'PROFILE.CAPABILITY.NOT_GRANTED' });
    expect(
      await db.prisma.profile_cells.count({
        where: { profile_key: 'p.stranger' },
      }),
    ).toBe(0);
  });

  it('refuses a stale base and a second publication of one draft', async () => {
    const older = await draft('p.stale');
    const newer = await draft('p.stale');
    await publish(newer.id);
    await expect(publish(older.id)).rejects.toMatchObject({
      code: 'RELEASE.TRANSITION.CONFLICT',
    });
    await expect(publish(newer.id)).rejects.toMatchObject({
      code: 'RELEASE.TRANSITION.CONFLICT',
    });
  });

  it('takes no further cell once a draft holds all its rows', async () => {
    const { id } = await draft('p.sealed');
    await expect(
      sql(`INSERT INTO public.profile_cell_draft_cells
        (draft_id, cell_count, position, dimension, subject, label, status)
        VALUES ('${id}', 1, 2, 'locale', 'sw', 'x', 'PLANNED')`),
    ).rejects.toThrow(/profile_cell_draft_cells_position/);
    await reconnect(db);
    await expect(
      sql(`INSERT INTO public.profile_cell_draft_cells
        (draft_id, cell_count, position, dimension, subject, label, status)
        VALUES ('${id}', 2, 2, 'locale', 'sw', 'x', 'PLANNED')`),
    ).rejects.toThrow(/profile_cell_draft_cells_draft_fk/);
    await reconnect(db);
  });

  it('refuses at commit a draft that does not hold every row it declares', async () => {
    for (const statement of [
      `INSERT INTO public.profile_cell_drafts
         (profile_key, base_version, cell_count, reason, drafted_by, intent_id, request_digest)
       VALUES ('p.short', 0, 1, 'x', '${DRAFTER}', 'intent-short', repeat('a', 64))`,
      `INSERT INTO public.access_duty_platform_rule_drafts
         (base_version, pair_count, reason, drafted_by, intent_id, request_digest)
       VALUES (0, 1, 'x', '${DRAFTER}', gen_random_uuid(), repeat('a', 64))`,
    ]) {
      await expect(sql(statement)).rejects.toThrow(/incomplete draft: 0 of 1/);
      await reconnect(db);
    }
  });

  it('applies a replayed write once', async () => {
    const dto: CohortProfilesCellDraftDto = {
      intent_id: randomUUID(),
      profile_key: 'p.replay',
      reason: 'evidence review',
      cells: [cell('en', 'EVIDENCED')],
    };
    const a = await cells.draft(person(DRAFTER), dto);
    const b = await cells.draft(person(DRAFTER), dto);
    expect(b.id).toBe(a.id);
    const intent_id = randomUUID();
    const one = await cells.publish(person(APPROVER), a.id, { intent_id });
    const two = await cells.publish(person(APPROVER), a.id, { intent_id });
    expect(two.id).toBe(one.id);
    expect(
      await db.prisma.profile_cells.count({
        where: { profile_key: 'p.replay' },
      }),
    ).toBe(1);
  });

  it('never fills a version a manifest already names', async () => {
    await db.prisma.release_manifests.create({
      data: {
        environment: 'staging',
        sequence: 1,
        manifest_digest: 'a'.repeat(64),
        cohort_key: 'coh.named',
        profile_key: 'p.named',
        profile_version: 4,
        not_before: new Date(0),
        not_after: new Date('2999-01-01T00:00:00Z'),
        enabled_operations: [],
        manifest_bytes: '{}',
        state: 'ADMITTED',
        intent_id: 'seed-named',
        request_digest: 'b'.repeat(64),
        admitted_by: DRAFTER,
      },
    });
    const published = await publish((await draft('p.named')).id);
    expect(published.profile_version).toBe(5);
  });

  it('reads the version in force, never a draft, a future version or a newer row', async () => {
    const reader = new ProfileClaimsService(db.prisma);
    const check = () =>
      reader.checkClaims(APPROVER, {
        profile_key: 'p.force',
        blocks: [{ surface: 'marketing', text: 'Language en' }],
      });
    const refused = { code: 'PROFILE.CLAIM.UNSUPPORTED' };
    await publish((await draft('p.force', 'UNAVAILABLE')).id);
    await draft('p.force');
    await expect(check()).rejects.toMatchObject(refused);
    await publish((await draft('p.force')).id, {
      effective_from: '2999-01-01T00:00:00.000Z',
    });
    await expect(check()).rejects.toMatchObject(refused);
    // A row newer than the publication in force is not read.
    await db.prisma.profile_cells.create({
      data: {
        profile_key: 'p.force',
        profile_version: 9,
        dimension: 'locale',
        subject: 'en',
        label: 'Language en',
        status: 'EVIDENCED',
        evidence_ref: 'evidence/en',
      },
    });
    await expect(check()).rejects.toMatchObject(refused);
  });

  it('keeps the earlier reading while only a future publication exists', async () => {
    const reader = new ProfileClaimsService(db.prisma);
    await db.prisma.profile_cells.create({
      data: {
        profile_key: 'p.legacy',
        profile_version: 1,
        dimension: 'locale',
        subject: 'en',
        label: 'Language en',
        status: 'UNAVAILABLE',
      },
    });
    await publish((await draft('p.legacy')).id, {
      effective_from: '2999-01-01T00:00:00.000Z',
    });
    await expect(
      reader.checkClaims(APPROVER, {
        profile_key: 'p.legacy',
        blocks: [{ surface: 'marketing', text: 'Language en' }],
      }),
    ).rejects.toMatchObject({ code: 'PROFILE.CLAIM.UNSUPPORTED' });
  });

  it('refuses a backdated effective_from', async () => {
    const { id } = await draft('p.back');
    await expect(
      publish(id, { effective_from: '2001-01-01T00:00:00.000Z' }),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });

  it('pages drafts and publications by keyset', async () => {
    await publish((await draft('p.page')).id);
    await publish((await draft('p.page')).id);
    const one = await cells.listPublications(person(APPROVER), {
      profile_key: 'p.page',
      limit: 1,
    });
    const two = await cells.listPublications(person(APPROVER), {
      profile_key: 'p.page',
      limit: 1,
      cursor: one.next_cursor!,
    });
    expect(one.items.map((i) => i.profile_version)).toEqual([2]);
    expect(two.items.map((i) => i.profile_version)).toEqual([1]);
    expect(two.next_cursor).toBeNull();
    const drafts = await cells.listDrafts(person(DRAFTER), {
      profile_key: 'p.page',
    });
    expect(drafts.items).toHaveLength(2);
    // The response projection drops nothing a stored row carries.
    expect(undeclaredResponseKeys(ProfileCellDraftPageView, drafts)).toEqual(
      [],
    );
    expect(undeclaredResponseKeys(ProfileCellPublicationPageView, one)).toEqual(
      [],
    );
  });

  it.each([
    'profile_cells',
    'profile_cell_drafts',
    'profile_cell_publications',
  ])('refuses update, delete and truncate on %s', async (table) => {
    await publish((await draft(`p.guard.${table}`)).id);
    for (const statement of [
      `UPDATE public.${table} SET profile_key = 'x'`,
      `DELETE FROM public.${table}`,
      `TRUNCATE public.${table} CASCADE`,
    ]) {
      await expect(sql(statement)).rejects.toThrow(/append-only/);
      await reconnect(db);
    }
  });

  it.each([
    'profile_cell_drafts',
    'profile_cell_draft_cells',
    'profile_cell_publications',
  ])(
    'enables row security on %s and grants client roles nothing',
    async (table) => {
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
