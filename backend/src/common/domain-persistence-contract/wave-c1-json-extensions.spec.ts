/**
 * Features 47, 49 and 91 with feature 14 FR-008: what a version 1 row of the
 * wave's tables holds, run on the features' own migration files. Money, ids,
 * states and queried values are typed columns; the two JSON extensions left
 * are closed text keys.
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { WIRE_DRAFT_KEYS } from '../../alumni-outcomes/governed-evidence/evidence-stored-shape';
import {
  storedSubmission,
  TVET_SUBMISSION_KEYS,
} from '../../tvet/competency/tvet-producer-submission-stored';
import { decodeProducerSubmission } from '../../tvet/competency/tvet-producer-submission.types';
import { JSON_EXTENSION_REGISTRY } from './json-boundary.helper';

const REPOSITORY = join(__dirname, '../../../..');
const migration = (name: string) =>
  readFileSync(join(REPOSITORY, 'supabase/migrations', name), 'utf8');
const MONEY_KEY = /amount|currency/i;
/** An id or a state in either spelling: `x_id`, `xId`, `id`, state, status. */
const ID_OR_STATE_KEY =
  /(^id$|_id$|[a-z]Id$|(^|_)(state|status)($|_)|[a-z](State|Status)$|^action$|^withdrawn$)/;

/** The tables the four migrations hang from, and the two shared guards. */
const PREREQUISITES = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE TABLE public.tenants (id uuid PRIMARY KEY);
CREATE TABLE public.users (id uuid PRIMARY KEY);
CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid,
  UNIQUE (id, tenant_id), UNIQUE (tenant_id, id));
CREATE TABLE public.alumni_wire_prerequisites (id uuid PRIMARY KEY);
CREATE FUNCTION public.bp_domain_persistence_append_only_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'APPEND_ONLY'; END; $$;
CREATE FUNCTION public.bp_history_no_truncate_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'NO_TRUNCATE'; END; $$;
`;
const MIGRATIONS = [
  '20261229200000_alumni_governed_policy_receipts.sql',
  '20261229200100_tvet_producer_submission_reviews.sql',
  '20261229200200_alumni_governed_evidence_lifecycle.sql',
  '20261229200400_alumni_policy_receipt_disclosure_operations.sql',
  '20261229200500_alumni_policy_receipt_cost_approval_operations.sql',
  '20261229200600_alumni_wire_prerequisite_lifecycle.sql',
];

const id = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const SCHOOL = id(2);
const AUTHOR = id(3);

interface Reply {
  id: number;
  error?: string;
}

let child: ChildProcessWithoutNullStreams;
const waiting = new Map<number, (reply: Reply) => void>();
let sequence = 0;

function send(text: string, values?: unknown[]): Promise<string> {
  return new Promise((resolve) => {
    const call = ++sequence;
    waiting.set(call, (reply) => resolve(reply.error ?? 'stored'));
    child.stdin.write(`${JSON.stringify({ id: call, text, values })}\n`);
  });
}

function insert(table: string, row: Record<string, unknown>) {
  const columns = Object.keys(row);
  return send(
    `INSERT INTO public.${table} (${columns.join(',')}) VALUES (${columns
      .map((_column, index) => `$${index + 1}`)
      .join(',')})`,
    columns.map((column) => row[column]),
  );
}

beforeAll(async () => {
  child = spawn(process.execPath, [
    join(
      __dirname,
      '../../tvet/competency/tvet-producer-scope.pglite-runner.mjs',
    ),
  ]);
  createInterface({ input: child.stdout }).on('line', (line) => {
    const reply = JSON.parse(line) as Reply;
    waiting.get(reply.id)?.(reply);
    waiting.delete(reply.id);
  });
  expect(await send(PREREQUISITES)).toBe('stored');
  for (const name of MIGRATIONS)
    expect([name, await send(migration(name))]).toEqual([name, 'stored']);
  await insert('tenants', { id: TENANT });
  await insert('users', { id: AUTHOR });
  await insert('organizations', { id: SCHOOL, tenant_id: TENANT });
}, 120_000);

afterAll(() => {
  child.stdin.end();
});

let row = 100;
const receipt = (over: Record<string, unknown>) => {
  row += 1;
  return insert('alumni_governed_policy_receipts', {
    id: id(row),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    stream: `stream-${row}`,
    version_no: 1,
    operation: 'COST_REQUEST',
    actor_id: AUTHOR,
    subject_id: AUTHOR,
    reason: 'r',
    evidence_ref: 'e',
    provenance: 'p',
    intent_id: `intent-${row}`,
    intent_digest: 'd',
    purpose: 'FUNDRAISING',
    channel: 'SMS',
    amount_minor: '250000',
    currency: 'KES',
    ...over,
  });
};
const APPROVAL = {
  operation: 'COST_APPROVE',
  subject_id: id(4),
  effective_from: '2026-01-01T00:00:00Z',
  request_id: id(8),
};

describe('alumni_governed_policy_receipts version 1 holds no JSON', () => {
  it('stores a cost request and its approval in typed columns', async () => {
    await expect(receipt({})).resolves.toBe('stored');
    await expect(receipt(APPROVAL)).resolves.toBe('stored');
  });

  it.each([
    ['a cost request without an amount', { amount_minor: null }],
    ['a cost request without a currency', { currency: null }],
    ['money on a receipt that is not a cost', { operation: 'QUIET_PROPOSE' }],
    [
      'a cost approval with no effective instant',
      { ...APPROVAL, effective_from: null },
    ],
    [
      'a cost approval that names no request',
      { ...APPROVAL, request_id: null },
    ],
    [
      'a feedback receipt that names no participant',
      { operation: 'FEEDBACK_GRANT', amount_minor: null, currency: null },
    ],
    ['a purpose outside its list', { purpose: 'MARKETING' }],
    ['a channel outside its list', { channel: 'EMAIL' }],
  ])('refuses %s', async (_name, over) => {
    await expect(receipt(over)).resolves.toMatch(/violates check constraint/);
  });

  it('has no JSON column', async () => {
    await expect(
      send(`DO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.columns
        WHERE table_name IN ('alumni_governed_policy_receipts',
          'alumni_evidence_publications') AND data_type IN ('json', 'jsonb'))
        THEN RAISE EXCEPTION 'JSON_COLUMN'; END IF; END $$;`),
    ).resolves.toBe('stored');
  });
});

const submission = (over: Record<string, unknown>) => {
  row += 1;
  return insert('alumni_evidence_submissions', {
    id: id(row),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'WIRE_PREREQUISITE',
    subject_key: 'KE:KES',
    receipt_digest: 'd',
    policy_version_ref: 'p',
    snapshot_at: '2026-01-01T00:00:00Z',
    expires_at: '2027-01-01T00:00:00Z',
    reason: 'r',
    submitted_by: AUTHOR,
    payload: '{"compliance_ref":"c"}',
    country_code: 'KE',
    currency: 'KES',
    verified_at: '2026-01-01T00:00:00Z',
    ...over,
  });
};

describe('alumni_evidence_submissions.payload version 1', () => {
  it('stores a wire draft with its values typed beside its texts', async () => {
    await expect(submission({})).resolves.toBe('stored');
  });

  it.each([
    ['a currency in the payload', { payload: '{"currency":"KES"}' }],
    ['a country in the payload', { payload: '{"country_code":"KE"}' }],
    ['a wire draft without a currency', { currency: null }],
    ['a wire draft without a verification instant', { verified_at: null }],
    ['a currency on a journey draft', { family: 'JOURNEY', payload: null }],
  ])('refuses %s', async (_name, over) => {
    await expect(submission(over)).resolves.toMatch(
      /violates check constraint/,
    );
  });
});

const publication = async (family: string, values: Record<string, unknown>) => {
  row += 1;
  const draft = id(row);
  const wire = family === 'WIRE_PREREQUISITE';
  await submission({
    id: draft,
    family,
    ...(!wire && {
      payload: null,
      country_code: null,
      currency: null,
      verified_at: null,
    }),
  });
  return insert('alumni_evidence_publications', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    submission_id: draft,
    family,
    subject_key: `subject-${row}`,
    version: 1,
    state: 'AVAILABLE',
    policy_version_ref: 'p',
    snapshot_at: '2026-01-01T00:00:00Z',
    expires_at: '2027-01-01T00:00:00Z',
    submitted_by: AUTHOR,
    published_by: id(5),
    ...values,
  });
};
const NUMBERS = { numerator: 12, denominator: 36, nonresponse_count: 12 };
const JOURNEY = {
  journey: 'transcript',
  surface: 'PORTAL',
  mode: 'CONNECTED_ONLY',
  admitted_in_profile: 'profile-v1',
};
const PLACES = {
  level: 'COUNTRY',
  filter_key: 'all',
  region_codes: '{KE,UG}',
  region_counts: '{12,11}',
};

describe('alumni_evidence_publications freezes its values', () => {
  it.each([
    ['a metric version', 'METRIC_VALUES', NUMBERS],
    ['a geography version', 'GEOGRAPHY', PLACES],
    ['a journey version', 'JOURNEY', JOURNEY],
    ['a wire version, which holds none', 'WIRE_PREREQUISITE', {}],
    ['a withheld metric version', 'METRIC_VALUES', { state: 'WITHHELD' }],
  ])('stores %s', async (_name, family, values) => {
    await expect(publication(family, values)).resolves.toBe('stored');
  });

  it.each([
    ['an available version without its values', 'METRIC_VALUES', {}],
    [
      'a withheld version with values',
      'METRIC_VALUES',
      { ...NUMBERS, state: 'WITHHELD' },
    ],
    [
      'a region without its count',
      'GEOGRAPHY',
      { ...PLACES, region_counts: '{12}' },
    ],
  ])('refuses %s', async (_name, family, values) => {
    await expect(publication(family, values)).resolves.toMatch(
      /violates check constraint/,
    );
  });

  it('refuses a later change of a frozen value', async () => {
    await publication('METRIC_VALUES', NUMBERS);
    await expect(
      send('UPDATE public.alumni_evidence_publications SET numerator = 1'),
    ).resolves.toMatch(/APPEND_ONLY/);
  });
});

const INSTANT = '2026-01-01T00:00:00.000Z';
const common = {
  intentId: id(20),
  authorId: AUTHOR,
  reason: 'r',
  evidenceRef: 'e',
  effectiveFrom: INSTANT,
  effectiveUntil: null,
};

const request = (over: Record<string, unknown>) => {
  row += 1;
  return insert('tvet_producer_submissions', {
    id: id(row),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'competency_rule_versions',
    author_id: AUTHOR,
    payload: '{"reason":"r"}',
    request_digest: 'd',
    ...over,
  });
};

describe('tvet_producer_submissions.payload version 1', () => {
  it('splits a decoded request into typed columns and declared keys', async () => {
    const { columns, payload } = storedSubmission(
      decodeProducerSubmission('placement_records', {
        ...common,
        attachmentId: id(21),
        partnerId: id(22),
        baseVersion: 0,
        withdrawn: false,
        amount: '1.00',
      }),
    );
    for (const key of Object.keys(payload))
      expect(TVET_SUBMISSION_KEYS).toContain(key);
    expect(columns).toMatchObject({
      attachment_id: id(21),
      partner_id: id(22),
      base_version: 0,
      withdrawn: false,
    });
    await expect(
      request({ ...columns, payload: JSON.stringify(payload) }),
    ).resolves.toBe('stored');
  });

  it.each(['authorId', 'attachmentId', 'action', 'withdrawn', 'effectiveFrom'])(
    'refuses %s in the payload',
    async (key) => {
      await expect(
        request({ payload: JSON.stringify({ [key]: 'x' }) }),
      ).resolves.toMatch(/violates check constraint/);
    },
  );
});

describe('the registered extensions', () => {
  it.each([
    ['alumni_evidence_submissions.payload', WIRE_DRAFT_KEYS],
    ['tvet_producer_submissions.payload', TVET_SUBMISSION_KEYS],
  ])('%s declares its keys: no money, id or state', (column, keys) => {
    const entry = JSON_EXTENSION_REGISTRY.find((e) => e.column === column);
    expect([...(entry?.keys ?? [])].sort()).toEqual([...keys].sort());
    expect(entry?.keys.filter((key) => MONEY_KEY.test(key))).toEqual([]);
    expect(entry?.keys.filter((key) => ID_OR_STATE_KEY.test(key))).toEqual([]);
  });
});
