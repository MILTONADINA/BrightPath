/**
 * Feature 33 FR-016..FR-020 on a real PostgreSQL (PGlite) holding the whole
 * committed migration chain, driven through the real Prisma client: the
 * lifecycles, the append-only guards, the database checks, row security and
 * the client-role grants. Nothing is faked but the two approver ports.
 */
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { startReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import type { PrismaService } from '../prisma/prisma.service';
import type { PlatformOperatorPort } from '../common/security-content/governed-record.helper';
import { PublishedRedirectVersions } from '../common/security-content/redirect-allowlist-published.service';
import { RedirectAllowlistLifecycleService } from '../common/security-content/redirect-allowlist-lifecycle.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { SecurityProfileLifecycleService } from '../common/session-custody/security-profile-lifecycle.service';
import { SecurityProfileVersionService } from '../common/session-custody/security-profile-version.service';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { latestRetentionPolicy } from './security-incident-evidence.helper';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';
import { latestVisitorProcedure } from './security-visitor-entries.helper';

const REPOSITORY = join(__dirname, '../../..');
const GOVERNED_TABLES = [
  'security_entry_procedure_drafts',
  'security_entry_procedure_publications',
  'security_retention_policy_drafts',
  'security_retention_policy_publications',
  'security_profile_version_drafts',
  'security_profile_version_publications',
  'redirect_allowlist_version_drafts',
  'redirect_allowlist_version_publications',
];
const APPEND_ONLY = [
  ...GOVERNED_TABLES,
  'security_entry_procedures',
  'security_retention_policies',
  'security_profile_versions',
];

const drafterId = randomUUID();
const approverId = randomUUID();
const platform: PlatformOperatorPort = {
  mayDraft: (_f, person) => Promise.resolve(person === drafterId),
  mayApprove: (_f, person) => Promise.resolve(person === approverId),
};

describe('feature 33 governed records on the whole migration chain', () => {
  let prisma: PrismaService;
  let stop: () => Promise<void>;
  const tenants = [randomUUID(), randomUUID()];
  const schools = [randomUUID(), randomUUID(), randomUUID()];
  const actor = (userId: string, school = 0) => ({
    userId,
    tenantId: tenants[school === 2 ? 1 : 0],
    schoolId: schools[school],
  });

  beforeAll(async () => {
    process.env.MIGRATIONS_DIR = join(REPOSITORY, 'supabase/migrations');
    process.env.PGLITE_REPLAY_MODULE = join(
      REPOSITORY,
      'scripts/lib/pglite-whole-chain-replay.mjs',
    );
    ({ prisma, stop } = await startReleaseAuthorityDb('boot-sign-in'));
    // The PGlite socket drops the connection on a failed statement, so a
    // statement that must be refused is run inside the database instead.
    await prisma.$executeRawUnsafe(
      `CREATE FUNCTION public.fixture_refusal(statement text) RETURNS text
       LANGUAGE plpgsql AS $$
       BEGIN EXECUTE statement; RETURN 'accepted';
       EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$`,
    );
    // A trigger on an unrelated table that runs whatever it is handed.
    await prisma.$executeRawUnsafe(
      `CREATE TABLE public.fixture_poke (statement text)`,
    );
    await prisma.$executeRawUnsafe(
      `CREATE FUNCTION public.fixture_poke_run() RETURNS trigger
       LANGUAGE plpgsql AS $$
       BEGIN EXECUTE NEW.statement; RETURN NEW; END $$`,
    );
    await prisma.$executeRawUnsafe(
      `CREATE TRIGGER fixture_poke_run AFTER INSERT ON public.fixture_poke
       FOR EACH ROW EXECUTE FUNCTION public.fixture_poke_run()`,
    );
    for (const person of [drafterId, approverId]) {
      // audit_logs.user_id references public.users.
      await prisma.$executeRaw`INSERT INTO auth.users (id, email) VALUES (${person}::uuid, ${`${person}@fixture.example`})`;
      await prisma.$executeRaw`INSERT INTO public.users (id, email, first_name, last_name) VALUES (${person}::uuid, ${`${person}@fixture.example`}, 'Fixture', 'Person') ON CONFLICT (id) DO NOTHING`;
    }
    for (const tenant of tenants) {
      await prisma.$executeRaw`INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES (${tenant}::uuid,'fixture','school',${tenant},'KE')`;
    }
    for (const [index, school] of schools.entries()) {
      const tenant = tenants[index === 2 ? 1 : 0];
      await prisma.$transaction([
        prisma.$executeRaw`INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES (${school}::uuid,${tenant}::uuid,'fixture','school',true)`,
        prisma.$executeRaw`INSERT INTO public.schools (tenant_id,organization_id,name,type,level) VALUES (${tenant}::uuid,${school}::uuid,'fixture','k12','secondary')`,
      ]);
    }
  }, 600000);

  afterAll(async () => {
    await stop?.();
  });

  const access = () =>
    new SecurityGovernanceAccess(
      {
        isNamedApprover: (_s, _f, person) =>
          Promise.resolve(person === approverId),
      },
      {
        grantedCapabilities: (_t, user) =>
          Promise.resolve(
            user === drafterId
              ? ['security.visitor.record', 'security.incident.review']
              : [],
          ),
      },
    );
  const publication = () => ({ intent_id: randomUUID(), reason: 'approved' });
  /** What the database answers to a statement: 'accepted' or its error. */
  const refusal = async (statement: string) => {
    const [row] = await prisma.$queryRaw<Array<{ answer: string }>>`
      SELECT public.fixture_refusal(${statement}) AS answer`;
    return row.answer;
  };

  it('publishes and supersedes an entry procedure the visitor register reads', async () => {
    const service = new SecurityEntryProceduresService(prisma, access());
    const content = () => ({
      intent_id: randomUUID(),
      reason: 'gate review',
      required_fields: ['phone' as const],
      retention_class: 'visitor-standard',
      day_boundary_minutes: 0,
    });
    for (const version of [1, 2]) {
      const draft = await service.draft(actor(drafterId), content());
      const body = publication();
      const done = await service.publish(actor(approverId), draft.id, body);
      expect(done.version).toBe(version);
      expect(
        (await service.publish(actor(approverId), draft.id, body)).id,
      ).toBe(done.id);
    }
    await service.draft(actor(drafterId), content());
    expect(
      await latestVisitorProcedure(prisma, actor(drafterId)),
    ).toMatchObject({ version: 2 });
    for (const school of [1, 2]) {
      expect(
        await latestVisitorProcedure(prisma, actor(drafterId, school)),
      ).toBeNull();
      expect(
        (await service.listDrafts(actor(approverId, school), {})).data,
      ).toEqual([]);
    }
    const head = await service.listDrafts(actor(drafterId), { limit: 2 });
    const tail = await service.listDrafts(actor(drafterId), {
      limit: 2,
      cursor: head.next_cursor ?? undefined,
    });
    expect([head.data.length, tail.data.length]).toEqual([2, 1]);
    const versions = await service.listVersions(actor(drafterId), {
      limit: 1,
    });
    expect(
      (
        await service.listVersions(actor(drafterId), {
          cursor: versions.next_cursor ?? undefined,
        })
      ).data.map((v) => v.version),
    ).toEqual([1]);
  });

  it('publishes retention policies numbered per school and kind', async () => {
    const service = new SecurityRetentionPoliciesService(prisma, access());
    for (const [retentionClass, version] of [
      ['class-a', 1],
      ['class-b', 2],
    ] as const) {
      const draft = await service.draft(actor(drafterId), {
        intent_id: randomUUID(),
        reason: 'counsel advice',
        record_kind: 'incident_evidence',
        retention_class: retentionClass,
        period_days: 5,
      });
      const done = await service.publish(
        actor(approverId),
        draft.id,
        publication(),
      );
      expect(done.version).toBe(version);
    }
    expect(
      await latestRetentionPolicy(
        prisma,
        actor(drafterId),
        'incident_evidence',
      ),
    ).toMatchObject({ retention_class: 'class-b' });
  });

  it('publishes a security profile version the custody reader loads', async () => {
    const reader = new SecurityProfileVersionService(prisma);
    const service = new SecurityProfileLifecycleService(
      prisma,
      platform,
      reader,
    );
    for (const [version, age] of [
      [1, 60],
      [2, 30],
    ]) {
      const draft = await service.draft(drafterId, {
        intent_id: randomUUID(),
        reason: 'rotation',
        profile_id: 'custody.test',
        parameters: { entries: {}, required_provider_features: [] },
        evidence_max_age_seconds: age,
      });
      // Bound from the second version on: with a pool of one connection, a
      // publication that read the bound row inside its transaction would hang.
      if (version === 2) {
        process.env.SECURITY_PROFILE_ID = 'custody.test';
        process.env.SECURITY_PROFILE_VERSION = '1';
      }
      const done = await service.publish(approverId, draft.id, publication());
      expect(done.version).toBe(version);
    }
    expect(
      await reader.loadBound({ profileId: 'custody.test', version: 1 }),
    ).toMatchObject({ version: 1, evidenceMaxAgeSeconds: 60 });
    const page = await service.listVersions(approverId, 'custody.test', {});
    expect(page.data.map((v) => v.version)).toEqual([2, 1]);
  });

  it('puts an approved redirect version in force and refuses an inexact row', async () => {
    const service = new RedirectAllowlistLifecycleService(prisma, platform);
    const reader = new RedirectAllowlistService(
      prisma,
      new PublishedRedirectVersions(prisma),
    );
    const later = () => new Date(Date.now() + 1000);
    expect(await reader.entriesFor('portal', later())).toEqual([]);
    const draft = await service.draft(drafterId, {
      intent_id: randomUUID(),
      reason: 'domain',
      surface: 'portal',
      entries: [
        { origin: 'https://a.example.org', path_prefix: '/reset' },
        { origin: 'http://localhost:8080', path_prefix: '/' },
      ],
    });
    expect(await reader.entriesFor('portal', later())).toEqual([]);
    await service.publish(approverId, draft.id, publication());
    expect(
      (await reader.entriesFor('portal', later())).map((e) => [
        e.origin,
        e.pathPrefix,
      ]),
    ).toEqual([
      ['http://localhost:8080', '/'],
      ['https://a.example.org', '/reset'],
    ]);
    for (const origin of [
      'https://*.example.org',
      'https://a.example.org/path',
      'http://a.example.org',
    ]) {
      expect(
        await refusal(
          `INSERT INTO public.redirect_allowlist_version_drafts (surface,origins,base_version,reason,drafted_by,intent_id,request_digest) VALUES ('api', ARRAY['https://ok.example.org', '${origin}'], 0, 'r', '${drafterId}', '${randomUUID()}', 'd')`,
        ),
      ).toMatch(/origins_check/);
    }
  });

  it('refuses in the database an origin or path that is not exact', async () => {
    const insert = (origins: string, paths: string) =>
      refusal(
        `INSERT INTO public.redirect_allowlist_version_drafts (surface,origins,path_prefixes,base_version,reason,drafted_by,intent_id,request_digest) VALUES ('api', ${origins}, ${paths}, 0, 'r', '${drafterId}', '${randomUUID()}', 'd')`,
      );
    for (const origin of [
      `'https://a.example.org:443'`,
      `'http://localhost:80'`,
      `'https://a.example.org:0443'`,
      `'https://127.1'`,
      `'https://10.0.0.256'`,
      `E'https://a.example.org\\nhttps://b.example.org'`,
    ]) {
      expect(await insert(`ARRAY[${origin}]`, `ARRAY['/']`)).toMatch(
        /strict_origins_check/,
      );
    }
    for (const paths of [
      `ARRAY[]::text[]`,
      `ARRAY['/', '/extra']`,
      `ARRAY['reset']`,
      `ARRAY['/a/../b']`,
      `ARRAY['/a//b']`,
      `ARRAY['/*']`,
      `ARRAY['/a b']`,
      `ARRAY[NULL]::text[]`,
    ]) {
      expect(await insert(`ARRAY['https://a.example.org']`, paths)).toMatch(
        /paths_check/,
      );
    }
    expect(
      await insert(
        `ARRAY['https://127.0.0.1', 'https://a.example.org:8443']`,
        `ARRAY['/', '/reset-password']`,
      ),
    ).toBe('accepted');
  });

  /** A fresh draft of one family and a direct publication of it. */
  const directPublication: Record<
    string,
    () => Promise<(drafter: string) => string>
  > = {
    security_entry_procedure: async () => {
      const id = randomUUID();
      await prisma.$executeRaw`INSERT INTO public.security_entry_procedure_drafts (id,tenant_id,organization_id,retention_class,day_boundary_minutes,base_version,reason,drafted_by,intent_id,request_digest) VALUES (${id}::uuid,${tenants[0]}::uuid,${schools[0]}::uuid,'c',0,0,'r',${drafterId}::uuid,${randomUUID()}::uuid,'d')`;
      // Version 1 of the school exists, so only the guard under test can fail.
      return (drafter) =>
        `INSERT INTO public.security_entry_procedure_publications (tenant_id,organization_id,draft_id,drafted_by,published_by,version,reason,intent_id,request_digest) VALUES ('${tenants[0]}','${schools[0]}','${id}','${drafter}','${drafterId}',1,'r','${randomUUID()}','d')`;
    },
    security_retention_policy: async () => {
      const id = randomUUID();
      await prisma.$executeRaw`INSERT INTO public.security_retention_policy_drafts (id,tenant_id,organization_id,record_kind,retention_class,period_days,base_version,reason,drafted_by,intent_id,request_digest) VALUES (${id}::uuid,${tenants[0]}::uuid,${schools[0]}::uuid,'visitor_entry','direct',5,0,'r',${drafterId}::uuid,${randomUUID()}::uuid,'d')`;
      // The version row travels in the same statement: it cannot stay behind
      // without a publication, and only the guard under test can fail.
      return (drafter) =>
        `WITH version AS (INSERT INTO public.security_retention_policies (tenant_id,organization_id,record_kind,retention_class,period_days,version) VALUES ('${tenants[0]}','${schools[0]}','visitor_entry','direct',5,90)) INSERT INTO public.security_retention_policy_publications (tenant_id,organization_id,draft_id,drafted_by,published_by,record_kind,retention_class,version,reason,intent_id,request_digest) VALUES ('${tenants[0]}','${schools[0]}','${id}','${drafter}','${drafterId}','visitor_entry','direct',90,'r','${randomUUID()}','d')`;
    },
    security_profile_version: async () => {
      const id = randomUUID();
      await prisma.$executeRaw`INSERT INTO public.security_profile_version_drafts (id,profile_id,parameters,evidence_max_age_seconds,base_version,reason,drafted_by,intent_id,request_digest) VALUES (${id}::uuid,'custody.test','{"entries":{},"required_provider_features":[]}'::jsonb,60,0,'r',${drafterId}::uuid,${randomUUID()}::uuid,'d')`;
      return (drafter) =>
        `INSERT INTO public.security_profile_version_publications (draft_id,drafted_by,approved_by,profile_id,version,reason,intent_id,request_digest) VALUES ('${id}','${drafter}','${drafterId}','custody.test',1,'r','${randomUUID()}','d')`;
    },
    redirect_allowlist_version: async () => {
      const id = randomUUID();
      await prisma.$executeRaw`INSERT INTO public.redirect_allowlist_version_drafts (id,surface,origins,base_version,reason,drafted_by,intent_id,request_digest) VALUES (${id}::uuid,'native','{}',0,'r',${drafterId}::uuid,${randomUUID()}::uuid,'d')`;
      return (drafter) =>
        `INSERT INTO public.redirect_allowlist_version_publications (draft_id,drafted_by,approved_by,surface,version,reason,intent_id,request_digest) VALUES ('${id}','${drafter}','${drafterId}','native',1,'r','${randomUUID()}','d')`;
    },
  };

  it.each([
    'security_entry_procedure',
    'security_retention_policy',
    'security_profile_version',
    'redirect_allowlist_version',
  ])(
    'refuses in the database too a %s publisher who drafted it, or a forged drafter',
    async (family) => {
      const publish = await directPublication[family]();
      // The approver is the drafter.
      expect(await refusal(publish(drafterId))).toMatch(/two_people/);
      // Naming someone else as the drafter breaks the composite foreign key.
      expect(await refusal(publish(randomUUID()))).toMatch(/draft_fk/);
    },
  );

  // Readers take a version row as in force, so none may be committed without
  // the publication that claims it. Each case differs from a published row in
  // one column, so dropping that column from the guard lets the row in.
  const procedureRow = (tenant: string, school: string, version: number) =>
    `INSERT INTO public.security_entry_procedures (tenant_id,organization_id,retention_class,day_boundary_minutes,version) VALUES ('${tenant}','${school}','c',0,${version})`;
  const retentionRow = (
    tenant: string,
    school: string,
    kind: string,
    retentionClass: string,
    version: number,
  ) =>
    `INSERT INTO public.security_retention_policies (tenant_id,organization_id,record_kind,retention_class,period_days,version) VALUES ('${tenant}','${school}','${kind}','${retentionClass}',5,${version})`;
  const profileRow = (profile: string, version: number) =>
    `INSERT INTO public.security_profile_versions (profile_id,version,parameters,evidence_max_age_seconds,approved_by,approved_at) VALUES ('${profile}',${version},'{"entries":{},"required_provider_features":[]}',60,'${approverId}',now())`;
  const [home, away] = tenants;
  const [first, second] = schools;

  it.each([
    ['entry procedure of another tenant', procedureRow(away, first, 1)],
    ['entry procedure of another school', procedureRow(home, second, 1)],
    ['entry procedure of another version', procedureRow(home, first, 9)],
    [
      'retention policy of another tenant',
      retentionRow(away, first, 'incident_evidence', 'class-a', 1),
    ],
    [
      'retention policy of another school',
      retentionRow(home, second, 'incident_evidence', 'class-a', 1),
    ],
    [
      'retention policy of another record kind',
      retentionRow(home, first, 'round_observation', 'class-a', 1),
    ],
    [
      'retention policy of another class',
      retentionRow(home, first, 'incident_evidence', 'class-z', 1),
    ],
    [
      'retention policy of another version',
      retentionRow(home, first, 'incident_evidence', 'class-a', 9),
    ],
    ['security profile of another id', profileRow('custody.other', 1)],
    ['security profile of another version', profileRow('custody.test', 9)],
  ])(
    'refuses a version row no publication claims: %s (F1)',
    async (_name, insert) => {
      // The wrapper's block ends before commit, so the check is pulled forward.
      expect(await refusal(`${insert}; SET CONSTRAINTS ALL IMMEDIATE`)).toMatch(
        /no publication/,
      );
    },
  );

  it('refuses the row at a real commit too and keeps nothing (F1)', async () => {
    await expect(
      prisma.$executeRawUnsafe(profileRow('custody.bare', 1)),
    ).rejects.toThrow(/no publication/);
    // The PGlite socket drops after a failed statement: spend the dead one.
    await prisma.$queryRaw`SELECT 1`.catch(() => undefined);
    expect(
      await prisma.security_profile_versions.count({
        where: { profile_id: 'custody.bare' },
      }),
    ).toBe(0);
  });

  it('commits a version with its publication under the backend role (F1)', async () => {
    const id = randomUUID();
    await prisma.$transaction([
      prisma.$executeRawUnsafe('SET LOCAL ROLE service_role'),
      prisma.$executeRawUnsafe(
        `INSERT INTO public.security_profile_version_drafts (id,profile_id,parameters,evidence_max_age_seconds,base_version,reason,drafted_by,intent_id,request_digest) VALUES ('${id}','custody.role','{"entries":{},"required_provider_features":[]}',60,0,'r','${drafterId}','${randomUUID()}','d')`,
      ),
      prisma.$executeRawUnsafe(profileRow('custody.role', 1)),
      prisma.$executeRawUnsafe(
        `INSERT INTO public.security_profile_version_publications (draft_id,drafted_by,approved_by,profile_id,version,reason,intent_id,request_digest) VALUES ('${id}','${drafterId}','${approverId}','custody.role',1,'r','${randomUUID()}','d')`,
      ),
    ]);
    expect(
      await prisma.security_profile_versions.count({
        where: { profile_id: 'custody.role' },
      }),
    ).toBe(1);
  });

  it.each(APPEND_ONLY)('never updates or deletes %s', async (name) => {
    const column = name === 'security_profile_versions' ? 'profile_id' : 'id';
    const [{ n }] = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM public.${name}`,
    );
    expect(n).toBeGreaterThan(0);
    for (const statement of [
      `UPDATE public.${name} SET ${column} = ${column}`,
      `DELETE FROM public.${name}`,
    ]) {
      expect(await refusal(statement)).toMatch(/append-only/);
    }
  });

  it.each(GOVERNED_TABLES)(
    'has row security on %s, grants client roles nothing and refuses truncate',
    async (name) => {
      const [row] = await prisma.$queryRawUnsafe<
        Array<{ rls: boolean; granted: boolean }>
      >(
        `SELECT c.relrowsecurity AS rls,
           bool_or(has_table_privilege(r.role, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) AS granted
         FROM pg_class c, (VALUES ('anon'), ('authenticated')) AS r(role)
         WHERE c.oid = 'public.${name}'::regclass GROUP BY c.relrowsecurity`,
      );
      expect(row).toEqual({ rls: true, granted: false });
      expect(await refusal(`TRUNCATE public.${name} CASCADE`)).toMatch(
        /append-only/,
      );
    },
  );

  // CASCADE reaches the publications table, whose own guard refuses too: the
  // answer has to name the table that was truncated.
  it.each(GOVERNED_TABLES)(
    'refuses truncate of %s by its own guard (F2)',
    async (name) => {
      expect(await refusal(`TRUNCATE public.${name} CASCADE`)).toBe(
        `${name} is append-only (TRUNCATE)`,
      );
    },
  );

  it.each(APPEND_ONLY)(
    'refuses a delete of %s issued from inside an unrelated trigger',
    async (name) => {
      const [{ n }] = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
        `SELECT count(*)::int AS n FROM public.${name}`,
      );
      expect(n).toBeGreaterThan(0);
      expect(
        await refusal(
          `INSERT INTO public.fixture_poke VALUES ('DELETE FROM public.${name}')`,
        ),
      ).toMatch(/append-only/);
    },
  );

  it.each([
    ['neither parent is gone', 'tenant', 'school', /append-only/],
    ['the tenant row is gone', 'no tenant', 'school', /^accepted$/],
    ['the school row is gone', 'tenant', 'no school', /^accepted$/],
  ])(
    'judges a nested delete by the parents: %s',
    async (_name, tenant, school, answer) => {
      // The guard itself, on a table with no cascade to decide the order.
      await prisma.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS public.fixture_scoped (tenant_id uuid, organization_id uuid)`,
      );
      await prisma.$executeRawUnsafe(
        `DROP TRIGGER IF EXISTS fixture_scoped_guard ON public.fixture_scoped`,
      );
      await prisma.$executeRawUnsafe(`TRUNCATE public.fixture_scoped`);
      await prisma.$executeRawUnsafe(
        `INSERT INTO public.fixture_scoped VALUES ('${tenant === 'tenant' ? tenants[0] : randomUUID()}', '${school === 'school' ? schools[0] : randomUUID()}')`,
      );
      await prisma.$executeRawUnsafe(
        `CREATE TRIGGER fixture_scoped_guard BEFORE DELETE ON public.fixture_scoped
         FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change()`,
      );
      expect(
        await refusal(
          `INSERT INTO public.fixture_poke VALUES ('DELETE FROM public.fixture_scoped')`,
        ),
      ).toMatch(answer);
    },
  );

  it('still lets a school leave with its records', async () => {
    const school = schools[0];
    const count = async () => {
      const [row] = await prisma.$queryRaw<Array<{ n: number }>>`
        SELECT count(*)::int AS n FROM public.security_entry_procedure_publications
        WHERE organization_id = ${school}::uuid`;
      return row.n;
    };
    expect(await count()).toBe(2);
    expect(
      await refusal(`DELETE FROM public.organizations WHERE id = '${school}'`),
    ).toBe('accepted');
    expect(await count()).toBe(0);
  });

  it('still lets a tenant leave with its records', async () => {
    const service = new SecurityEntryProceduresService(prisma, access());
    const draft = await service.draft(actor(drafterId, 2), {
      intent_id: randomUUID(),
      reason: 'gate review',
      required_fields: [],
      retention_class: 'visitor-standard',
      day_boundary_minutes: 0,
    });
    await service.publish(actor(approverId, 2), draft.id, publication());
    const count = async () => {
      const [row] = await prisma.$queryRaw<Array<{ n: number }>>`
        SELECT count(*)::int AS n FROM public.security_entry_procedure_publications
        WHERE tenant_id = ${tenants[1]}::uuid`;
      return row.n;
    };
    expect(await count()).toBe(1);
    // Inherited: finance's materialization trigger writes a row for the tenant
    // that is leaving, so no tenant can be deleted with it on. It is switched
    // off in this throwaway database only.
    await prisma.$executeRawUnsafe(
      `DO $$ DECLARE r record; BEGIN
         FOR r IN SELECT tgrelid::regclass AS t FROM pg_trigger
           WHERE tgname = 'finance_materialization_generation'
         LOOP EXECUTE format(
           'ALTER TABLE %s DISABLE TRIGGER finance_materialization_generation', r.t);
         END LOOP;
       END $$`,
    );
    expect(
      await refusal(`DELETE FROM public.tenants WHERE id = '${tenants[1]}'`),
    ).toBe('accepted');
    expect(await count()).toBe(0);
  });
});
