/**
 * Feature 33 FR-028..FR-032 on a real PostgreSQL (PGlite) holding the whole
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
import { SECURITY_PARAMETER_KEYS } from '../common/session-custody/security-profile.helper';
import { SecurityProfileDraftView } from '../common/session-custody/security-profile-lifecycle.dto';
import { projectResponse } from '../common/validation/response-projection';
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
  // One provider session per person and tenant; each proved its second factor.
  const sessions = new Map<string, string>();
  const sessionOf = (userId: string, school: number) =>
    sessions.get(`${userId}:${school === 2 ? 1 : 0}`);
  const actor = (userId: string, school = 0) => ({
    userId,
    sessionId: sessionOf(userId, school),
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
    for (const person of [drafterId, approverId]) {
      await prisma.$executeRaw`INSERT INTO public.bff_session_principals (user_id) VALUES (${person}::uuid) ON CONFLICT (user_id) DO NOTHING`;
      for (const index of tenants.keys()) {
        const session = randomUUID();
        sessions.set(`${person}:${index}`, session);
        await prisma.$executeRaw`
          INSERT INTO public.auth_mfa_elevations
            (subject_user_id, provider_session_id, factor_id, principal_epoch, elevated_at)
          SELECT ${person}::uuid, ${session}, ${randomUUID()}, epoch, clock_timestamp()
            FROM public.bff_session_principals WHERE user_id = ${person}::uuid`;
      }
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

  it("[FR-031] keeps a draft's parameters in typed columns and gives them back", async () => {
    const service = new SecurityProfileLifecycleService(
      prisma,
      platform,
      new SecurityProfileVersionService(prisma),
    );
    // Every setting of the closed catalogue: the database names them too.
    const parameters = {
      entries: Object.fromEntries(
        SECURITY_PARAMETER_KEYS.map((key, i) => [
          key,
          i % 2 === 0 ? { min: 1, max: 2147483647 } : { allowed: [4, 3] },
        ]),
      ),
      required_provider_features: ['mfa', 'refresh_reuse_window'],
    };
    const draft = await service.draft(drafterId, {
      intent_id: randomUUID(),
      reason: 'columns',
      profile_id: 'custody.columns',
      parameters,
      evidence_max_age_seconds: 60,
    });
    expect(draft.parameters).toEqual(parameters);
    const listed = await service.listDrafts(drafterId, 'custody.columns', {});
    expect(listed.data.map((row) => row.parameters)).toEqual([parameters]);
    // The route projects onto its view: the columns never reach the wire.
    expect(projectResponse(SecurityProfileDraftView, draft)).toEqual({
      id: draft.id,
      profile_id: 'custody.columns',
      parameters,
      evidence_max_age_seconds: 60,
      base_version: 0,
      reason: 'columns',
      drafted_by: drafterId,
      created_at: expect.any(Date),
    });
  });

  // A CHECK runs its function as the inserting role.
  it('[FR-031] only the backend role may run the bounds check', async () => {
    const roles = await prisma.$queryRawUnsafe<
      Array<{ role: string; may: boolean }>
    >(
      `SELECT r.role, has_function_privilege(r.role,
         'public.bpa_security_profile_parameters_valid(text[],integer[],integer[],text[],integer[],text[])',
         'EXECUTE') AS may
       FROM (VALUES ('anon'), ('authenticated'), ('service_role')) AS r(role)
       ORDER BY r.role`,
    );
    expect(roles).toEqual([
      { role: 'anon', may: false },
      { role: 'authenticated', may: false },
      { role: 'service_role', may: true },
    ]);
  });

  const insertDraft = (over: Record<string, string> = {}) => {
    const columns: Record<string, string> = {
      profile_id: `'custody.raw'`,
      range_settings: `ARRAY['bff.session.idle_seconds']`,
      range_minimums: 'ARRAY[1]',
      range_maximums: 'ARRAY[2]',
      allowed_settings: `ARRAY['auth.login.identifier_limit']`,
      allowed_values: 'ARRAY[3]',
      required_provider_features: `ARRAY['mfa']`,
      evidence_max_age_seconds: '60',
      base_version: '0',
      reason: `'r'`,
      drafted_by: `'${drafterId}'`,
      intent_id: `'${randomUUID()}'`,
      request_digest: `'d'`,
      ...over,
    };
    return refusal(
      `INSERT INTO public.security_profile_version_drafts (${Object.keys(columns).join(', ')}) VALUES (${Object.values(columns).join(', ')})`,
    );
  };

  it('[FR-031] the database accepts a draft inside the limits', async () => {
    expect(await insertDraft()).toBe('accepted');
  });

  it.each([
    [
      '33 feature names',
      {
        required_provider_features: `ARRAY(SELECT 'f' || n FROM generate_series(1, 33) n)`,
      },
    ],
    [
      'a feature name of 65 characters',
      { required_provider_features: `ARRAY[repeat('x', 65)]` },
    ],
    [
      'two names joined by a newline',
      { required_provider_features: `ARRAY[E'mfa\\npasskeys']` },
    ],
    [
      '33 allowed values for one setting',
      {
        allowed_settings: `ARRAY(SELECT 'auth.login.identifier_limit' FROM generate_series(1, 33))`,
        allowed_values: 'ARRAY(SELECT generate_series(1, 33))',
      },
    ],
    ['an unknown setting', { range_settings: `ARRAY['made.up']` }],
    ['a minimum above its maximum', { range_minimums: 'ARRAY[3]' }],
    ['a negative value', { allowed_values: 'ARRAY[-1]' }],
    ['a missing value', { allowed_values: 'ARRAY[NULL]::integer[]' }],
    ['lists of different lengths', { range_maximums: 'ARRAY[2, 3]' }],
    [
      'one setting with both rules',
      { allowed_settings: `ARRAY['bff.session.idle_seconds']` },
    ],
    [
      'one range given twice',
      {
        range_settings: `ARRAY['bff.session.idle_seconds', 'bff.session.idle_seconds']`,
        range_minimums: 'ARRAY[1, 1]',
        range_maximums: 'ARRAY[2, 2]',
      },
    ],
  ])('[FR-031] the database refuses %s', async (_name, over) => {
    expect(await insertDraft(over)).toContain(
      'security_profile_version_drafts_parameters_check',
    );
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
      origins: ['https://a.example.org', 'http://localhost:8080'],
    });
    expect(await reader.entriesFor('portal', later())).toEqual([]);
    await service.publish(approverId, draft.id, publication());
    expect(
      (await reader.entriesFor('portal', later())).map((e) => e.origin),
    ).toEqual(['http://localhost:8080', 'https://a.example.org']);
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

  it('refuses a publisher who is the drafter in the database too', async () => {
    const id = randomUUID();
    await prisma.$executeRaw`INSERT INTO public.redirect_allowlist_version_drafts (id,surface,origins,base_version,reason,drafted_by,intent_id,request_digest) VALUES (${id}::uuid,'native','{}',0,'r',${drafterId}::uuid,${randomUUID()}::uuid,'d')`;
    const publish = (drafter: string) =>
      refusal(
        `INSERT INTO public.redirect_allowlist_version_publications (draft_id,drafted_by,approved_by,surface,version,reason,intent_id,request_digest) VALUES ('${id}','${drafter}','${drafterId}','native',1,'r','${randomUUID()}','d')`,
      );
    expect(await publish(drafterId)).toMatch(/two_people/);
    // Naming someone else as the drafter breaks the composite foreign key.
    expect(await publish(randomUUID())).toMatch(/draft_fk/);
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
});
