/**
 * Feature 30 FR-062 / FR-063 / AS-R4-AC3: drafter records and the approvals
 * that read them, against a real PostgreSQL (PGlite) that replays the whole
 * migration chain. Real controllers, access service, grant adapter, source
 * resolver, roster mark, drafts service and approval services; only the
 * step-up (FR-061, proven elsewhere) and the profile read are stand-ins.
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import { OperatorDraftsService } from '../../cohort-profiles/operator-drafts.service';
import { releaseManifestDraft } from '../../cohort-profiles/operator-draft.helper';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { OpsSignalsService } from '../../cohort-profiles/ops-signals.service';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { ProfileLocaleAdmissionService } from '../../cohort-profiles/profile-locale-admission.service';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { ProfileBudgetsService } from '../../cohort-profiles/profile-budgets.service';
import {
  AncestryReleaseProvenance,
  UnavailableReleaseAncestryFacts,
} from '../../cohort-profiles/release-ancestry.helper';
import { ReleaseControlReadService } from '../../cohort-profiles/release-control-read.service';
import { ReleaseManifestAdmissionService } from '../../cohort-profiles/release-manifest-admission.service';
import { ReleaseManifestTransitionService } from '../../cohort-profiles/release-manifest-transition.service';
import { steppedUp } from '../../cohort-profiles/testing/operator-write.spec-helper';
import { PINNED_RELEASE_TRUST_REGISTRY } from '../../common/release-trust-registry';
import {
  EFFECT_REACHED,
  built,
  reachedEffect,
} from './authority-source.di.spec-helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from './authority-source.ports';
import { RoleGrantResolver } from './role-grant.resolver';
import type { CohortProfilesApproveSignalInventoryDto } from '../../cohort-profiles/dto/cohort-profiles-signals.dto';
import type {
  CohortProfilesLocaleAdmissionDto,
  CohortProfilesLocaleChecksDto,
} from '../../cohort-profiles/dto/cohort-profiles-evidence.dto';
import { operatorGrantTables } from './authority-source.operator-grant.spec-helper';
import { rosterFixture } from './authority-source.spec-helper';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import { PrismaOperatorRosterMark } from './operator-roster-mark.store';
import { RoleGrantCohortProfilesGrants } from './role-grant-module-adapters';

jest.setTimeout(180_000);

const DRAFTER = '11111111-1111-4111-8111-111111111111';
const SECOND = '22222222-2222-4222-8222-222222222222';
const THIRD = '33333333-3333-4333-8333-333333333333';
/** On the roster and admitted at the door; their stored grant is gone by the write. */
const ENDED = '44444444-4444-4444-8444-444444444444';
const CAPABILITIES = [
  'profile.locale.submit',
  'profile.locale.admit',
  'ops.signal_inventory.draft',
  'ops.signal_inventory.approve',
  'release.manifest.draft',
  'release.manifest.admit',
  'release.manifest.transition',
];
const NOT_GRANTED = { code: 'PROFILE.CAPABILITY.NOT_GRANTED' };
const MANIFEST = '{"cohort_key":"pilot"}';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let w: Awaited<ReturnType<typeof world>>;
const saved = { ...process.env };

async function world(client: PrismaService) {
  const now = Date.now();
  const entry = (person_id: string) => ({
    person_id,
    capabilities: CAPABILITIES,
    effective_from: new Date(now - 60_000).toISOString(),
    expires_at: new Date(now + 3_600_000).toISOString(),
    revoked: false,
  });
  const roster = rosterFixture({
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    rawEntries: [DRAFTER, SECOND, THIRD, ENDED].map(entry),
  }).current();
  const profile = { status: 'active', archived_at: null };
  const stored = operatorGrantTables(() => [DRAFTER, SECOND, THIRD, ENDED]); // FR-094
  // Owner and nomination ports keep their refusing defaults.
  const resolver = await built(
    AuthoritySourceResolver,
    {
      provide: PrismaService,
      useValue: {
        ...stored,
        profiles: {
          ...stored.profiles,
          findFirst: () => Promise.resolve(profile),
        },
      },
    },
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useValue: { current: () => Promise.resolve(roster) },
    },
    {
      provide: OPERATOR_ROSTER_MARK,
      useValue: new PrismaOperatorRosterMark(client),
    },
  );
  const drafts = new OperatorDraftsService(resolver, client);
  const access = new CohortProfilesAccessService(
    new RoleGrantCohortProfilesGrants(new RoleGrantResolver(client), resolver),
    steppedUp,
    drafts,
  );
  const transitions = new ManifestTransitionAuthority(client, resolver);
  const admission = new ReleaseManifestAdmissionService(
    resolver,
    client,
    PINNED_RELEASE_TRUST_REGISTRY,
    new AncestryReleaseProvenance(new UnavailableReleaseAncestryFacts()),
  );
  // The admission itself is proven elsewhere; here only whether it is reached.
  const admit = jest
    .spyOn(admission, 'admit')
    .mockImplementation(reachedEffect());
  return {
    admit,
    drafts: new OperatorDraftsController(access, drafts),
    evidence: new ProfileEvidenceController(
      access,
      new ProfileBudgetsService(client),
      new ProfileLocaleAdmissionService(client),
    ),
    signals: new OpsSignalsController(access, new OpsSignalsService(client)),
    release: new CohortProfileReleaseControlController(
      access,
      admission,
      new ReleaseManifestTransitionService(
        resolver,
        client,
        PINNED_RELEASE_TRUST_REGISTRY,
      ),
      new ReleaseControlReadService(client),
      transitions,
    ),
    transitions,
  };
}

const as = (sub: string) => ({ user: { sub } });

const pass: CohortProfilesLocaleChecksDto = {
  rtl: 'PASS',
  script_glyph: 'PASS',
  long_name: 'PASS',
  text_scale: 'PASS',
  keyboard: 'PASS',
  switch_access: 'PASS',
  screen_reader: 'PASS',
};
const english = (
  over: Partial<CohortProfilesLocaleAdmissionDto> = {},
): CohortProfilesLocaleAdmissionDto => ({
  intent_id: 'locale-en-1',
  surface: 'web',
  script: 'Latn',
  direction: 'ltr',
  translation_key_version: 'tk-1',
  untranslated_critical_keys: [],
  journeys: ['login', 'recovery'].map((journey) => ({
    journey,
    checks: pass,
    evidence_ref: `a11y/${journey}`,
  })),
  review_kind: 'professional',
  review_ref: 'review/en',
  a11y_ref: 'a11y/en',
  wcag_level: 'WCAG_2_2_AA',
  ...over,
});
const inventory = (
  over: Partial<CohortProfilesApproveSignalInventoryDto> = {},
): CohortProfilesApproveSignalInventoryDto => ({
  intent_id: 'inventory-1',
  inventory_type: 'OPERATIONS',
  journey: 'login',
  signal_name: 'login_outcome',
  unit: 'milliseconds',
  outcome_values: ['requested', 'succeeded', 'failed'],
  fields: [{ name: 'age_seconds', transform: 'NUMBER' }],
  labels: [],
  retention_class: 'ops-short',
  retention_days: 30,
  alert_owner: 'platform-operations',
  runbook_ref: 'runbooks/login',
  missing_signal_after_seconds: 900,
  ...over,
});

/** The write re-reads the grant in its own transaction, so the rows are real. */
async function storedOperator(client: PrismaService, id: string) {
  const email = `${id}@example.test`;
  await client.$executeRaw`INSERT INTO auth.users (id) VALUES (${id}::uuid) ON CONFLICT (id) DO NOTHING`;
  await client.$executeRaw`INSERT INTO public.profiles (id, status, email) VALUES (${id}::uuid, 'active', ${email}) ON CONFLICT (id) DO UPDATE SET status = 'active'`;
  await client.access_grants.create({
    data: {
      principal_id: id,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      operations: ['platform.tenant.provision'],
      mfa_condition: 'REQUIRED',
      effective_from: new Date(Date.now() - 60_000),
      status: 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: id.replaceAll('-', '').padEnd(64, '0'),
    },
  });
}

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  for (const id of [DRAFTER, SECOND, THIRD]) await storedOperator(prisma, id);
  w = await world(prisma);
});
afterAll(async () => {
  await db.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

const count = async (table: string) => {
  const [row] = await prisma.$queryRawUnsafe<{ n: number }[]>(
    `SELECT count(*)::int AS n FROM public.${table}`,
  );
  return row.n;
};

describe('AS-R4-AC3 locale evidence', () => {
  it('refuses admission of content nobody submitted', async () => {
    await expect(
      w.evidence.admitLocale(as(SECOND), { locale: 'en' }, english()),
    ).rejects.toMatchObject(NOT_GRANTED);
    await expect(count('locale_admissions')).resolves.toBe(0);
  });

  it('stores the submission with its submitter', async () => {
    const stored = await w.drafts.submitLocaleEvidence(
      as(DRAFTER),
      { locale: 'en' },
      english({ intent_id: 'submit-1' }),
    );
    expect(stored).toMatchObject({ kind: 'LOCALE_EVIDENCE' });
    const [row] = await prisma.platform_operator_drafts.findMany({
      where: { id: stored.id },
      select: { drafted_by: true, content_digest: true },
      take: 1,
    });
    expect(row).toEqual({
      drafted_by: DRAFTER,
      content_digest: stored.content_digest,
    });
  });

  it('refuses the submitter and writes nothing', async () => {
    await expect(
      w.evidence.admitLocale(as(DRAFTER), { locale: 'en' }, english()),
    ).rejects.toMatchObject(NOT_GRANTED);
    await expect(count('locale_admissions')).resolves.toBe(0);
  });

  it.each([
    ['another locale', 'sw', english()],
    ['changed evidence', 'en', english({ review_ref: 'review/other' })],
  ])('refuses %s than the submitted one', async (_name, locale, dto) => {
    await expect(
      w.evidence.admitLocale(as(SECOND), { locale }, dto),
    ).rejects.toMatchObject(NOT_GRANTED);
    await expect(count('locale_admissions')).resolves.toBe(0);
  });

  it('admits another rostered operator', async () => {
    await expect(
      w.evidence.admitLocale(as(SECOND), { locale: 'en' }, english()),
    ).resolves.toMatchObject({ locale: 'en', outcome: 'ADMITTED' });
    await expect(count('locale_admissions')).resolves.toBe(1);
  });

  it('keeps the approver out once they have submitted the same content', async () => {
    await w.drafts.submitLocaleEvidence(
      as(THIRD),
      { locale: 'en' },
      english({ intent_id: 'submit-2' }),
    );
    await expect(
      w.evidence.admitLocale(as(THIRD), { locale: 'en' }, english()),
    ).rejects.toMatchObject(NOT_GRANTED);
  });
});

describe('AS-R4-AC3 signal inventory', () => {
  it('refuses with no draft and the author, then admits another', async () => {
    await expect(
      w.signals.approve(as(SECOND), inventory()),
    ).rejects.toMatchObject(NOT_GRANTED);
    await w.drafts.draftSignalInventory(
      as(DRAFTER),
      inventory({ intent_id: 'draft-inv-1' }),
    );
    await expect(
      w.signals.approve(as(DRAFTER), inventory()),
    ).rejects.toMatchObject(NOT_GRANTED);
    await expect(count('signal_inventories')).resolves.toBe(0);
    await expect(
      w.signals.approve(as(SECOND), inventory()),
    ).resolves.toMatchObject({ status: 'APPROVED' });
    await expect(count('signal_inventories')).resolves.toBe(1);
  });
});

describe('AS-R4-AC3 release manifest', () => {
  const admit = (who: string) =>
    w.release.admit(as(who), {
      intent_id: 'admit-1',
      manifest: MANIFEST,
      signatures: [],
    });

  it('refuses with no draft and the submitter, then admits another', async () => {
    await expect(admit(SECOND)).rejects.toMatchObject(NOT_GRANTED);
    await w.drafts.draftManifest(as(DRAFTER), {
      intent_id: 'draft-man-1',
      manifest: MANIFEST,
    });
    await expect(admit(DRAFTER)).rejects.toMatchObject(NOT_GRANTED);
    expect(w.admit).not.toHaveBeenCalled();
    await expect(admit(SECOND)).rejects.toThrow(EFFECT_REACHED);
    expect(w.admit).toHaveBeenCalledTimes(1);
  });

  it('refuses a transition to the submitter and to the admitter', async () => {
    const now = new Date();
    const manifest = await prisma.release_manifests.create({
      data: {
        environment: 'staging',
        sequence: 1,
        manifest_digest: releaseManifestDraft(MANIFEST).digest,
        cohort_key: 'pilot',
        profile_key: 'first-school',
        profile_version: 1,
        not_before: now,
        not_after: new Date(now.getTime() + 3_600_000),
        enabled_operations: [],
        manifest_bytes: MANIFEST,
        state: 'ADMITTED',
        intent_id: 'admit-row-1',
        request_digest: 'a'.repeat(64),
        admitted_by: SECOND,
      },
      select: { id: true },
    });
    const granted = (who: string) =>
      w.transitions.transitionGranted(who, manifest.id);
    await expect(granted(DRAFTER)).resolves.toBe(false);
    await expect(granted(SECOND)).resolves.toBe(false);
    await expect(granted(THIRD)).resolves.toBe(true);
  });
});

describe('AS-R4-AC3 the drafter record itself', () => {
  const submit = (who: string) =>
    w.drafts.draftManifest(as(who), {
      intent_id: 'replayed-1',
      manifest: '{"cohort_key":"replay"}',
    });

  it('stores nothing for an operator whose stored grant ended before the write', async () => {
    const before = await count('platform_operator_drafts');
    await expect(
      w.drafts.draftManifest(as(ENDED), {
        intent_id: 'ended-1',
        manifest: '{"cohort_key":"ended"}',
      }),
    ).rejects.toMatchObject({ message: 'Operator duty not available' });
    await expect(count('platform_operator_drafts')).resolves.toBe(before);
  });

  it('replays one intent of one person and refuses it to another', async () => {
    const first = await submit(DRAFTER);
    const before = await count('platform_operator_drafts');
    await expect(submit(DRAFTER)).resolves.toEqual(first);
    await expect(submit(SECOND)).rejects.toMatchObject({
      code: 'PROFILE.INTENT.CONFLICT',
    });
    await expect(count('platform_operator_drafts')).resolves.toBe(before);
  });

  it('writes one audit fact per stored draft, without content', async () => {
    const facts = await prisma.control_plane_audit_facts.findMany({
      where: { action: 'operator.draft.stored' },
      select: { actor_id: true, details: true },
      take: 100,
    });
    expect(facts).toHaveLength(await count('platform_operator_drafts'));
    expect(JSON.stringify(facts)).not.toContain('cohort_key');
  });

  it.each([
    ['anon', []],
    ['authenticated', []],
    ['service_role', ['SELECT', 'INSERT']],
  ])('gives the %s role exactly %j', async (role, granted) => {
    const held: string[] = [];
    for (const right of ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
      const [row] = await prisma.$queryRawUnsafe<{ held: boolean }[]>(
        `SELECT has_table_privilege('${role}', 'public.platform_operator_drafts', '${right}') AS held`,
      );
      if (row.held) held.push(right);
    }
    expect(held).toEqual(granted);
  });

  it.each([
    `UPDATE public.platform_operator_drafts SET drafted_by = '${THIRD}'`,
    'DELETE FROM public.platform_operator_drafts',
    'TRUNCATE public.platform_operator_drafts',
  ])('refuses the table owner too: %s', async (sql) => {
    const before = await count('platform_operator_drafts');
    await expect(
      refusedBy('insufficient_privilege', sql),
    ).resolves.toBeDefined();
    await expect(count('platform_operator_drafts')).resolves.toBe(before);
  });

  it('has row security on and refuses a row with no drafter', async () => {
    const [table] = await prisma.$queryRawUnsafe<{ relrowsecurity: boolean }[]>(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_operator_drafts'::regclass`,
    );
    expect(table.relrowsecurity).toBe(true);
    const digest = `repeat('a', 64)`;
    await expect(
      refusedBy(
        'not_null_violation',
        `INSERT INTO public.platform_operator_drafts (kind, content_digest, content, intent_id, request_digest) VALUES ('RELEASE_MANIFEST', ${digest}, '{}', 'n-1', ${digest})`,
      ),
    ).resolves.toBeDefined();
    await expect(
      refusedBy(
        'check_violation',
        `INSERT INTO public.platform_operator_drafts (kind, content_digest, content, drafted_by, intent_id, request_digest) VALUES ('OTHER', ${digest}, '{}', '${THIRD}', 'n-2', ${digest})`,
      ),
    ).resolves.toBeDefined();
  });
});

/**
 * Runs a statement that must fail with exactly this condition. The failure is
 * caught inside the database (the test socket server drops its connection on
 * some errors); a statement that succeeds, or fails otherwise, rejects.
 */
function refusedBy(condition: string, sql: string) {
  return prisma.$executeRawUnsafe(
    `DO $probe$ BEGIN ${sql}; RAISE EXCEPTION 'not refused'; EXCEPTION WHEN ${condition} THEN NULL; END $probe$`,
  );
}
