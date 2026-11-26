import { HttpException } from '@nestjs/common';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { ErrorCode } from '../common/errors/error-codes';
import { mapTimetableDbError } from './timetable-version-errors.helper';

/**
 * BP-BLUEPRINT-0516-001 US-89.3 and BP-TIMETABLE-WITHDRAW-001 FR-017, database
 * half. The guarantees live in SQL: the reservations EXCLUDE constraint and the
 * publish/withdraw functions that re-validate at commit. The canonical backend
 * receipt mounts only backend/ (INV-VERIFY-010), so this *.repo-contract.test.ts
 * applies the real checked-in migrations to an in-process PostgreSQL (PGlite
 * with btree_gist) here, where a missing migration throws, and asserts the
 * refusals gate [84] (INV-VERIFY-097) collects on the host.
 */

type Step = { label: string; sql?: string; values?: unknown[]; file?: string };
type Result = {
  rows?: Record<string, unknown>[];
  error?: string;
  code?: string | null;
};

const REPO_ROOT = join(__dirname, '../../..');
// The two feature-89 migrations these tables and functions come from.
const MIGRATIONS = [
  'supabase/migrations/20261110124353_timetable_versions_tables.sql',
  'supabase/migrations/20261110124354_timetable_versions_functions.sql',
];
const RUNNER = join(__dirname, 'timetable-versions-pglite-runner.mjs');

/** Every statement runs in one fresh PGlite, in order (child process; see the runner). */
function run(steps: Step[]): Map<string, Result> {
  const out = execFileSync(process.execPath, [RUNNER], {
    input: JSON.stringify(steps),
    cwd: REPO_ROOT,
    maxBuffer: 16 * 1024 * 1024,
  });
  const results = JSON.parse(out.toString()) as Result[];
  expect(results).toHaveLength(steps.length);
  const byLabel = new Map<string, Result>();
  steps.forEach((step, index) => byLabel.set(step.label, results[index]));
  return byLabel;
}

const uid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const TENANT = uid(1, 1);
const ORG = uid(2, 1); // the school under test
const OTHER_ORG = uid(2, 2); // a second school of the same tenant
const PERIOD = uid(3, 1);
const CLASS = uid(4, 1);
const OTHER_CLASS = uid(4, 2);
const SECTION = uid(5, 1);
const OTHER_SECTION = uid(5, 2);
const STAFF = uid(6, 1);
const TEACHER_USER = uid(7, 1);
const SUBJECT = uid(8, 1);
const ROOM = uid(9, 1);
const ROOM_CORRECTED = uid(9, 2);
const FOREIGN_ROOM = uid(9, 3); // belongs to OTHER_ORG
const ACTOR = uid(10, 1);
const DRAFT_PUBLISHED = uid(20, 1);
const DRAFT_COLLISION = uid(20, 2);
const DRAFT_IMPOSSIBLE = uid(20, 3);
const DRAFT_CROSS_SCHOOL = uid(20, 4);
const DRAFT_UNVALIDATED = uid(20, 5);
const INTENT_FIRST = uid(21, 1);
const INTENT_COLLISION = uid(21, 2);
const INTENT_IMPOSSIBLE = uid(21, 3);
const INTENT_CROSS_SCHOOL = uid(21, 4);
const INTENT_SUPERSEDE = uid(21, 5);
const INTENT_WITHDRAW = uid(21, 6);

/**
 * The tables the two migrations read or alter. This is the fixture, not the
 * subject: only the feature-89 columns (facilities.organization_id and the
 * timetable_* tables) come from the migrations under test.
 */
const FIXTURE_SCHEMA = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.terms (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    start_date date NOT NULL, end_date date NOT NULL);
  CREATE TABLE public.classes (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id));
  CREATE TABLE public.programs (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id));
  CREATE TABLE public.class_sections (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    class_id uuid REFERENCES public.classes(id), program_id uuid REFERENCES public.programs(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id), user_id uuid NOT NULL);
  CREATE TABLE public.departments (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid);
  CREATE TABLE public.subjects (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL,
    department_id uuid REFERENCES public.departments(id));
  CREATE TABLE public.class_subjects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
    class_section_id uuid NOT NULL, subject_id uuid NOT NULL, teacher_id uuid, effective_to date);
  CREATE TABLE public.facilities (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    name text NOT NULL DEFAULT 'room');
  CREATE TABLE public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
    user_id uuid, action varchar(255) NOT NULL, resource_type varchar(100) NOT NULL,
    resource_id uuid, school_id uuid, changes jsonb, status varchar(50) NOT NULL);

  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES
    ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${TENANT}');
  INSERT INTO public.terms (id, tenant_id, start_date, end_date) VALUES
    ('${PERIOD}', '${TENANT}', '2026-09-01', '2026-12-15');
  INSERT INTO public.classes (id, tenant_id, organization_id) VALUES
    ('${CLASS}', '${TENANT}', '${ORG}'), ('${OTHER_CLASS}', '${TENANT}', '${OTHER_ORG}');
  INSERT INTO public.class_sections (id, tenant_id, class_id) VALUES
    ('${SECTION}', '${TENANT}', '${CLASS}'), ('${OTHER_SECTION}', '${TENANT}', '${OTHER_CLASS}');
  INSERT INTO public.staff (id, tenant_id, organization_id, user_id) VALUES
    ('${STAFF}', '${TENANT}', '${ORG}', '${TEACHER_USER}');
  INSERT INTO public.subjects (id, tenant_id) VALUES ('${SUBJECT}', '${TENANT}');
  INSERT INTO public.class_subjects (tenant_id, class_section_id, subject_id, teacher_id) VALUES
    ('${TENANT}', '${SECTION}', '${SUBJECT}', '${TEACHER_USER}');
  INSERT INTO public.facilities (id, tenant_id) VALUES
    ('${ROOM}', '${TENANT}'), ('${ROOM_CORRECTED}', '${TENANT}'), ('${FOREIGN_ROOM}', '${TENANT}');
`;

/** Fixture schema, both migrations, then the school that owns each room. */
const SETUP: Step[] = [
  { label: 'schema', sql: FIXTURE_SCHEMA },
  ...MIGRATIONS.map((file) => ({
    label: `migration:${file.split('/').pop()}`,
    file,
  })),
  {
    label: 'rooms-owned',
    sql: `UPDATE public.facilities SET organization_id = $1 WHERE id IN ($2, $3)`,
    values: [ORG, ROOM, ROOM_CORRECTED],
  },
  {
    label: 'foreign-room-owned',
    sql: `UPDATE public.facilities SET organization_id = $1 WHERE id = $2`,
    values: [OTHER_ORG, FOREIGN_ROOM],
  },
];

const POLICY: Step = {
  label: 'policy',
  sql: `INSERT INTO public.timetable_policy_versions (
          tenant_id, organization_id, version_no, allocation_model, collision_rule,
          margin_before_min, margin_after_min, notice_minutes, custody_minutes,
          accommodation_version, max_slots_per_version, max_slots_per_request, intent_id, created_by)
        VALUES ($1, $2, 1, 'fixed_cohort', 'exception_allowed', 0, 0, 0, 1440, 1, 2000, 500,
          gen_random_uuid(), $3)
        RETURNING id`,
  values: [TENANT, ORG, ACTOR],
};

type Slot = { no: number; start?: string; end?: string; room?: string | null };

/** A draft row plus its slots; `base` is the pointer version it was drafted against. */
function draftSteps(
  label: string,
  draftId: string,
  slots: Slot[],
  base: number,
): Step[] {
  return [
    {
      label: `${label}-version`,
      sql: `INSERT INTO public.timetable_versions (
              id, tenant_id, organization_id, period_id, state, name, school_timezone,
              policy_version_id, created_by, base_version)
            VALUES ($1, $2, $3, $4, 'draft', 'Term timetable', 'UTC',
              (SELECT id FROM public.timetable_policy_versions
                WHERE tenant_id = $2 AND organization_id = $3 ORDER BY version_no DESC LIMIT 1),
              $5, $6)
            RETURNING id`,
      values: [draftId, TENANT, ORG, PERIOD, ACTOR, base],
    },
    ...slots.map((slot) => ({
      label: `${label}-slot-${slot.no}`,
      sql: `INSERT INTO public.timetable_version_slots (
              tenant_id, organization_id, version_id, slot_no, class_section_id, subject_id,
              local_day, local_start, local_end, local_date_from, local_date_to,
              room_id, staff_ids, cohort_ids)
            VALUES ($1, $2, $3, $4, $5, $6, 1, $7, $8, '2026-09-07', '2026-09-28', $9, ARRAY[$10]::uuid[], ARRAY[$5]::uuid[])`,
      values: [
        TENANT,
        ORG,
        draftId,
        slot.no,
        SECTION,
        SUBJECT,
        slot.start ?? '08:00',
        slot.end ?? '08:40',
        slot.room === undefined ? ROOM : slot.room,
        STAFF,
      ],
    })),
  ];
}

/** Marks a draft validated: the deliberate step a publisher must not skip. */
const validateDraft = (
  label: string,
  draftId: string,
  slotCount: number,
): Step => ({
  label: `${label}-validated`,
  sql: `UPDATE public.timetable_versions
           SET state = 'validated', validated_at = now(), validated_by = $2, slot_count = $3
         WHERE id = $1`,
  values: [draftId, ACTOR, slotCount],
});

const validateVersion = (label: string, draftId: string): Step => ({
  label,
  sql: `SELECT public.timetable_version_validate($1, $2, $3, 'UTC') AS report`,
  values: [TENANT, ORG, draftId],
});

const publishVersion = (
  label: string,
  draftId: string,
  intent: string,
  revision = 1,
): Step => ({
  label,
  sql: `SELECT public.timetable_version_publish($1, $2, $3, $4, $5, $6, 'UTC') AS id`,
  values: [TENANT, ORG, draftId, ACTOR, intent, revision],
});

/** The validation report's error kinds, sorted, for a labelled step. */
const types = (results: Map<string, Result>, label: string) =>
  ((results.get(label)?.rows?.[0].report ?? []) as { type: string }[])
    .map((entry) => entry.type)
    .sort();

describe('feature 89 timetable reservations and withdraw/supersede at the database', () => {
  it('BP-BLUEPRINT-0516-001 US-89.3 NOT_PROVEN (the live exclusion_violation to TIMETABLE.RESOURCE_CONFLICT mapping under two concurrent sessions and utilization completeness labelling are not exercised): one publication reserves room, staff and cohort atomically and the exclusion constraint refuses a second overlapping claim', () => {
    const results = run([
      ...SETUP,
      POLICY,
      ...draftSteps('draft', DRAFT_PUBLISHED, [{ no: 1 }], 0),
      validateDraft('draft', DRAFT_PUBLISHED, 1),
      validateVersion('draft-report', DRAFT_PUBLISHED),
      publishVersion('publish', DRAFT_PUBLISHED, INTENT_FIRST),
      {
        label: 'reservations',
        sql: `SELECT resource_kind, count(*)::int AS claims
                FROM public.timetable_reservations WHERE released_at IS NULL
               GROUP BY resource_kind ORDER BY resource_kind`,
        values: [],
      },
      // A second publisher wanting the same room, teacher and cohort at an
      // overlapping instant is refused by the constraint itself, not by a check.
      ...(['room', 'staff', 'cohort'] as const).map((kind) => ({
        label: `claim-${kind}`,
        sql: `INSERT INTO public.timetable_reservations (
                tenant_id, organization_id, version_id, slot_no, resource_kind, resource_id, during)
              VALUES ($1, $2, (SELECT version_id FROM public.timetable_publication_pointer
                                WHERE tenant_id = $1 AND organization_id = $2),
                2, $3, $4, tstzrange('[2026-09-07T08:20:00Z, 2026-09-07T08:30:00Z)'))
              RETURNING id`,
        values: [
          TENANT,
          ORG,
          kind,
          kind === 'room' ? ROOM : kind === 'staff' ? STAFF : SECTION,
        ],
      })),
      {
        // Touching, not overlapping: the constraint must not refuse a claim that
        // starts exactly when the live one ends.
        label: 'claim-adjacent',
        sql: `INSERT INTO public.timetable_reservations (
                tenant_id, organization_id, version_id, slot_no, resource_kind, resource_id, during)
              VALUES ($1, $2, (SELECT version_id FROM public.timetable_publication_pointer
                                WHERE tenant_id = $1 AND organization_id = $2),
                2, 'room', $3, tstzrange('[2026-09-07T08:40:00Z, 2026-09-07T08:50:00Z)'))
              RETURNING id`,
        values: [TENANT, ORG, ROOM],
      },
    ]);

    expect(
      results.get('migration:20261110124353_timetable_versions_tables.sql')
        ?.error,
    ).toBeUndefined();
    expect(
      results.get('migration:20261110124354_timetable_versions_functions.sql')
        ?.error,
    ).toBeUndefined();
    expect(results.get('draft-report')?.rows?.[0].report).toEqual([]);
    expect(results.get('publish')?.error).toBeUndefined();
    // Four weekly occurrences (2026-09-07/14/21/28) of one slot claim every kind
    // in the same commit: the reservation is atomic across room, staff and cohort.
    expect(results.get('reservations')?.rows).toEqual([
      { resource_kind: 'cohort', claims: 4 },
      { resource_kind: 'room', claims: 4 },
      { resource_kind: 'staff', claims: 4 },
    ]);
    for (const kind of ['room', 'staff', 'cohort'] as const) {
      expect(results.get(`claim-${kind}`)?.error).toMatch(
        /exclusion constraint "timetable_reservations_no_overlap"/,
      );
      expect(results.get(`claim-${kind}`)?.code).toBe('23P01');
    }
    expect(results.get('claim-adjacent')?.error).toBeUndefined();
  });

  it('BP-BLUEPRINT-0516-001 US-89.3 NOT_PROVEN (the live exclusion_violation to TIMETABLE.RESOURCE_CONFLICT mapping under two concurrent sessions and utilization completeness labelling are not exercised): a venue correction publishes a new immutable version that supersedes the old, releases its claims and keeps per-recipient delivery states independent', () => {
    const results = run([
      ...SETUP,
      POLICY,
      ...draftSteps('draft', DRAFT_PUBLISHED, [{ no: 1 }], 0),
      validateDraft('draft', DRAFT_PUBLISHED, 1),
      publishVersion('publish-1', DRAFT_PUBLISHED, INTENT_FIRST),
      // The venue is corrected on the kept draft (new revision, rebased on pointer 1).
      {
        label: 'rebase',
        sql: `UPDATE public.timetable_versions
                 SET revision = 2, base_version = 1, state = 'draft'
               WHERE id = $1`,
        values: [DRAFT_PUBLISHED],
      },
      {
        label: 'correct-venue',
        sql: `UPDATE public.timetable_version_slots SET room_id = $2 WHERE version_id = $1`,
        values: [DRAFT_PUBLISHED, ROOM_CORRECTED],
      },
      validateVersion('corrected-report', DRAFT_PUBLISHED),
      {
        label: 'revalidate',
        sql: `UPDATE public.timetable_versions
                 SET state = 'validated', validated_at = now(), validated_by = $2
               WHERE id = $1`,
        values: [DRAFT_PUBLISHED, ACTOR],
      },
      publishVersion('publish-2', DRAFT_PUBLISHED, INTENT_SUPERSEDE, 2),
      {
        label: 'versions',
        sql: `SELECT state, version_no,
                     supersedes IS NOT NULL AS supersedes_first
                FROM public.timetable_versions WHERE version_no IS NOT NULL ORDER BY version_no`,
        values: [],
      },
      {
        label: 'claims',
        sql: `SELECT count(*)::int AS live,
                     count(*) FILTER (WHERE v.version_no = 1)::int AS live_on_first
                FROM public.timetable_reservations r
                JOIN public.timetable_versions v ON v.id = r.version_id
               WHERE r.released_at IS NULL`,
        values: [],
      },
      {
        label: 'facts',
        sql: `SELECT kind, successor_version_id = (SELECT id FROM public.timetable_versions WHERE version_no = 2) AS superseded_by_new
                FROM public.timetable_withdrawals`,
        values: [],
      },
      {
        label: 'deliveries',
        sql: `SELECT v.version_no, count(*)::int AS recipients, bool_and(d.state = 'queued') AS all_queued
                FROM public.timetable_deliveries d
                JOIN public.timetable_versions v ON v.id = d.version_id
               GROUP BY v.version_no ORDER BY v.version_no`,
        values: [],
      },
    ]);

    expect(results.get('corrected-report')?.rows?.[0].report).toEqual([]);
    expect(results.get('publish-2')?.error).toBeUndefined();
    expect(results.get('versions')?.rows).toEqual([
      { state: 'superseded', version_no: 1, supersedes_first: false },
      { state: 'published', version_no: 2, supersedes_first: true },
    ]);
    // The superseded version's claims are released by the fact; only the new one holds any.
    expect(results.get('claims')?.rows).toEqual([
      { live: 12, live_on_first: 0 },
    ]);
    expect(results.get('facts')?.rows).toEqual([
      { kind: 'supersede', superseded_by_new: true },
    ]);
    // A notification row is per recipient per version, so it never proves publication.
    expect(results.get('deliveries')?.rows).toEqual([
      { version_no: 1, recipients: 1, all_queued: true },
      { version_no: 2, recipients: 1, all_queued: true },
    ]);
  });

  it('BP-TIMETABLE-WITHDRAW-001 FR-017: a supersede that introduces a collision, an impossible time or a cross-school reference is refused, and the four operation mappings stay independent after a withdrawal', () => {
    const results = run([
      ...SETUP,
      POLICY,
      ...draftSteps('draft', DRAFT_PUBLISHED, [{ no: 1 }], 0),
      validateDraft('draft', DRAFT_PUBLISHED, 1),
      publishVersion('publish', DRAFT_PUBLISHED, INTENT_FIRST),
      // Three ways a superseding draft must not slip past validated publication.
      ...draftSteps(
        'collision',
        DRAFT_COLLISION,
        [
          { no: 1, start: '08:00', end: '09:00' },
          { no: 2, start: '08:30', end: '09:30' },
        ],
        1,
      ),
      validateDraft('collision', DRAFT_COLLISION, 2),
      validateVersion('collision-report', DRAFT_COLLISION),
      publishVersion('publish-collision', DRAFT_COLLISION, INTENT_COLLISION),
      ...draftSteps(
        'impossible',
        DRAFT_IMPOSSIBLE,
        [{ no: 1, start: '09:00', end: '08:00' }],
        1,
      ),
      validateDraft('impossible', DRAFT_IMPOSSIBLE, 1),
      validateVersion('impossible-report', DRAFT_IMPOSSIBLE),
      publishVersion('publish-impossible', DRAFT_IMPOSSIBLE, INTENT_IMPOSSIBLE),
      ...draftSteps(
        'cross-school',
        DRAFT_CROSS_SCHOOL,
        [{ no: 1, room: FOREIGN_ROOM }],
        1,
      ),
      validateDraft('cross-school', DRAFT_CROSS_SCHOOL, 1),
      validateVersion('cross-school-report', DRAFT_CROSS_SCHOOL),
      publishVersion(
        'publish-cross-school',
        DRAFT_CROSS_SCHOOL,
        INTENT_CROSS_SCHOOL,
      ),
      {
        label: 'preserved',
        sql: `SELECT v.state,
                     p.version_id = v.id AS is_current,
                     p.pointer_version,
                     (SELECT count(*)::int FROM public.timetable_versions WHERE version_no IS NOT NULL) AS versions,
                     (SELECT count(*)::int FROM public.timetable_reservations WHERE released_at IS NULL) AS live
                FROM public.timetable_versions v
                JOIN public.timetable_publication_pointer p
                  ON p.tenant_id = v.tenant_id AND p.organization_id = v.organization_id
                 AND p.period_id = v.period_id
               WHERE v.state = 'published'`,
        values: [],
      },
      // Withdrawal: an effective-time fact, the draft kept, the pointer cleared.
      {
        label: 'withdraw',
        sql: `SELECT public.timetable_version_withdraw(
                $1, $2, (SELECT version_id FROM public.timetable_publication_pointer
                          WHERE tenant_id = $1 AND organization_id = $2),
                $3, $4, now(), NULL, 'Wrong venue list', 1) AS fact`,
        values: [TENANT, ORG, ACTOR, INTENT_WITHDRAW],
      },
      {
        label: 'after-withdraw',
        sql: `SELECT (SELECT version_id FROM public.timetable_publication_pointer
                      WHERE tenant_id = '${TENANT}' AND organization_id = '${ORG}') IS NULL AS pointer_cleared,
                     (SELECT pointer_version FROM public.timetable_publication_pointer
                      WHERE tenant_id = '${TENANT}' AND organization_id = '${ORG}') AS pointer_version,
                     (SELECT state FROM public.timetable_versions WHERE id = $1) AS kept_draft_state,
                     (SELECT count(*)::int FROM public.timetable_versions
                       WHERE version_no IS NOT NULL AND state IN ('published', 'superseded')) AS current_versions,
                     (SELECT count(*)::int FROM public.timetable_reservations WHERE released_at IS NULL) AS live`,
        values: [DRAFT_PUBLISHED],
      },
      // The withdraw entry point cannot publish: a draft is not a publication.
      {
        label: 'withdraw-draft',
        sql: `SELECT public.timetable_version_withdraw($1, $2, $3, $4, $5, now(), NULL, 'Cancelled', 0) AS fact`,
        values: [TENANT, ORG, DRAFT_PUBLISHED, ACTOR, uid(21, 7)],
      },
      // The publish entry point cannot skip validation: an unvalidated draft is refused.
      ...draftSteps('unvalidated', DRAFT_UNVALIDATED, [{ no: 1 }], 2),
      publishVersion('publish-unvalidated', DRAFT_UNVALIDATED, uid(21, 8)),
    ]);

    expect(results.get('publish')?.error).toBeUndefined();
    // Each superseding draft is reported before publication, error kind by kind.
    expect(types(results, 'collision-report')).toEqual([
      'class_collision',
      'room_collision',
      'teacher_collision',
    ]);
    expect(types(results, 'impossible-report')).toEqual([
      'impossible_local_time',
    ]);
    expect(types(results, 'cross-school-report')).toEqual(['cross_school']);
    expect(
      JSON.stringify(results.get('cross-school-report')?.rows),
    ).not.toContain(FOREIGN_ROOM);
    for (const label of [
      'publish-collision',
      'publish-impossible',
      'publish-cross-school',
    ]) {
      expect(results.get(label)?.error).toBe('timetable.validation_failed');
      expect(results.get(label)?.code).toBe('23514');
    }
    // The published version survives all three attempts, with no partial reservation.
    expect(results.get('preserved')?.rows).toEqual([
      {
        state: 'published',
        is_current: true,
        pointer_version: 1,
        versions: 1,
        live: 12,
      },
    ]);
    expect(results.get('withdraw')?.error).toBeUndefined();
    expect(results.get('after-withdraw')?.rows).toEqual([
      {
        pointer_cleared: true,
        pointer_version: 2,
        kept_draft_state: 'validated',
        current_versions: 0,
        live: 0,
      },
    ]);
    expect(results.get('withdraw-draft')?.error).toBe(
      'timetable.not_published',
    );
    expect(results.get('publish-unvalidated')?.error).toBe(
      'timetable.validation_required',
    );
  });

  it('BP-BLUEPRINT-0516-001 US-89.3 two publishers whose rooms, staff and cohorts overlap only through the configured margins: both validate, exactly one commits, the other gets 409 TIMETABLE.RESOURCE_CONFLICT naming the resource and no partial reservation remains', () => {
    const PERIOD_B = uid(3, 2);
    const DRAFT_A = uid(20, 11);
    const DRAFT_B = uid(20, 12);
    // Two consecutive terms of one school: the first ends Monday 2026-09-07 and
    // the second starts the next day, so the terms do not overlap.
    const terms: Step = {
      label: 'terms',
      sql: `UPDATE public.terms SET end_date = '2026-09-07' WHERE id = '${PERIOD}';
            INSERT INTO public.terms (id, tenant_id, start_date, end_date)
              VALUES ('${PERIOD_B}', '${TENANT}', '2026-09-08', '2026-12-15');`,
    };
    // 30-minute setup/travel margins on both sides of every slot.
    const marginPolicy: Step = {
      ...POLICY,
      sql: (POLICY.sql ?? '').replace(
        "'exception_allowed', 0, 0,",
        "'exception_allowed', 30, 30,",
      ),
    };
    const draft = (
      label: string,
      id: string,
      period: string,
      day: number,
      date: string,
      start: string,
      end: string,
    ): Step[] => [
      {
        label: `${label}-version`,
        sql: `INSERT INTO public.timetable_versions (
                id, tenant_id, organization_id, period_id, state, name, school_timezone,
                policy_version_id, created_by, base_version)
              VALUES ($1, $2, $3, $4, 'draft', 'Term timetable', 'UTC',
                (SELECT id FROM public.timetable_policy_versions
                  WHERE tenant_id = $2 AND organization_id = $3 ORDER BY version_no DESC LIMIT 1),
                $5, 0)`,
        values: [id, TENANT, ORG, period, ACTOR],
      },
      {
        label: `${label}-slot`,
        sql: `INSERT INTO public.timetable_version_slots (
                tenant_id, organization_id, version_id, slot_no, class_section_id, subject_id,
                local_day, local_start, local_end, local_date_from, local_date_to,
                room_id, staff_ids, cohort_ids)
              VALUES ($1, $2, $3, 1, $4, $5, $6, $7, $8, $9, $9, $10,
                ARRAY[$11]::uuid[], ARRAY[$4]::uuid[])`,
        values: [
          TENANT,
          ORG,
          id,
          SECTION,
          SUBJECT,
          day,
          start,
          end,
          date,
          ROOM,
          STAFF,
        ],
      },
      validateDraft(label, id, 1),
    ];
    const results = run([
      ...SETUP,
      terms,
      marginPolicy,
      // Monday 23:00-23:50 (+30 min after) and Tuesday 00:30-01:00 (-30 min
      // before): the bare slots never touch, the margins overlap 00:00-00:20.
      ...draft('a', DRAFT_A, PERIOD, 1, '2026-09-07', '23:00', '23:50'),
      ...draft('b', DRAFT_B, PERIOD_B, 2, '2026-09-08', '00:30', '01:00'),
      // The race window: each publisher's draft is valid before either commits.
      validateVersion('a-before', DRAFT_A),
      validateVersion('b-before', DRAFT_B),
      publishVersion('publish-a', DRAFT_A, INTENT_FIRST),
      publishVersion('publish-b', DRAFT_B, INTENT_COLLISION),
      validateVersion('b-after', DRAFT_B),
      {
        label: 'state',
        sql: `SELECT (SELECT count(*)::int FROM public.timetable_versions
                       WHERE state = 'published') AS published,
                     (SELECT count(*)::int FROM public.timetable_versions
                       WHERE source_draft_id = $1) AS b_versions,
                     (SELECT count(*)::int FROM public.timetable_reservations
                       WHERE released_at IS NULL) AS live,
                     (SELECT count(*)::int FROM public.timetable_reservations r
                        JOIN public.timetable_versions v ON v.id = r.version_id
                       WHERE v.source_draft_id = $1) AS b_claims,
                     (SELECT count(*)::int FROM public.timetable_publication_pointer
                       WHERE period_id = $2 AND version_id IS NOT NULL) AS b_pointer`,
        values: [DRAFT_B, PERIOD_B],
      },
    ]);

    expect(results.get('terms')?.error).toBeUndefined();
    expect(results.get('a-before')?.rows?.[0].report).toEqual([]);
    expect(results.get('b-before')?.rows?.[0].report).toEqual([]);
    expect(results.get('publish-a')?.error).toBeUndefined();
    const loserError = results.get('publish-b');
    expect(loserError?.error).toBe('timetable.validation_failed');
    const report = (results.get('b-after')?.rows?.[0].report ?? []) as Record<
      string,
      unknown
    >[];
    expect(report).toEqual([
      {
        type: 'published_collision',
        resource_kind: 'cohort',
        resource_id: SECTION,
        slot_no: 1,
      },
      {
        type: 'published_collision',
        resource_kind: 'room',
        resource_id: ROOM,
        slot_no: 1,
      },
      {
        type: 'published_collision',
        resource_kind: 'staff',
        resource_id: STAFF,
        slot_no: 1,
      },
    ]);
    // Exactly one commit; the loser left no version, claim or pointer behind.
    expect(results.get('state')?.rows).toEqual([
      { published: 1, b_versions: 0, live: 3, b_claims: 0, b_pointer: 0 },
    ]);

    // The publish service hands the real refusal and the fresh real report to
    // this mapper (timetable-version-publish.service.ts refusal()).
    let refused: unknown;
    try {
      mapTimetableDbError(
        Object.assign(
          new Error(`Raw query failed. ERROR: ${loserError?.error}`),
          { meta: { message: `ERROR: ${loserError?.error}` } },
        ),
        report,
      );
    } catch (error) {
      refused = error;
    }
    expect(refused).toBeInstanceOf(HttpException);
    const http = refused as HttpException;
    expect(http.getStatus()).toBe(409);
    expect(http.getResponse()).toMatchObject({
      code: ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      details: { resource_kind: 'cohort', resource_id: SECTION },
    });
  });
});
