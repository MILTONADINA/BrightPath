/**
 * Feature 14 FR-008: the four JSON extensions of features 47, 49 and 91.
 * Version 1 cases run the features' own migration files: what a version 1 row
 * holds, and that money never enters the JSON.
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import {
  EVIDENCE_PROJECTION_KEYS,
  WIRE_DRAFT_KEYS,
} from '../../alumni-outcomes/governed-evidence/evidence-stored-shape';
import { POLICY_PAYLOAD_KEYS } from '../../alumni/governed-policies/governed-policy-stored';
import {
  decodeProducerSubmission,
  TVET_SUBMISSION_KEYS,
} from '../../tvet/competency/tvet-producer-submission.types';
import { JSON_EXTENSION_REGISTRY } from './json-boundary.helper';

const REPOSITORY = join(__dirname, '../../../..');
const migration = (name: string) =>
  readFileSync(join(REPOSITORY, 'supabase/migrations', name), 'utf8');
const MONEY_KEY = /amount|currency/i;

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
  '20261223122000_alumni_governed_policy_receipts.sql',
  '20261223123000_tvet_producer_submission_reviews.sql',
  '20261223124000_alumni_governed_evidence_lifecycle.sql',
  '20261223202000_alumni_policy_receipt_disclosure_operations.sql',
  '20261223202100_alumni_policy_receipt_cost_approval_operations.sql',
  '20261223203000_alumni_wire_prerequisite_lifecycle.sql',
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
    payload: '{"purpose":"FUNDRAISING","channel":"SMS"}',
    intent_id: `intent-${row}`,
    intent_digest: 'd',
    amount_minor: '250000',
    currency: 'KES',
    ...over,
  });
};

describe('alumni_governed_policy_receipts.payload version 1', () => {
  it('stores a cost request with its money in typed columns', async () => {
    await expect(receipt({})).resolves.toBe('stored');
  });

  it.each([
    ['a currency in the payload', { payload: '{"currency":"KES"}' }],
    ['an amount in the payload', { payload: '{"amountMinor":"1"}' }],
    ['a cost request without an amount', { amount_minor: null }],
    ['a cost request without a currency', { currency: null }],
    [
      'money on a receipt that is not a cost',
      { operation: 'QUIET_PROPOSE', payload: '{}' },
    ],
    [
      'a cost approval with no effective instant',
      { operation: 'COST_APPROVE', subject_id: id(4), payload: '{}' },
    ],
  ])('refuses %s', async (_name, over) => {
    await expect(receipt(over)).resolves.toMatch(/violates check constraint/);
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
    payload: '{"country_code":"KE"}',
    currency: 'KES',
    ...over,
  });
};

describe('alumni_evidence_submissions.payload version 1', () => {
  it('stores a wire draft with its currency in a typed column', async () => {
    await expect(submission({})).resolves.toBe('stored');
  });

  it.each([
    ['a currency in the payload', { payload: '{"currency":"KES"}' }],
    ['a wire draft without a currency', { currency: null }],
    ['a currency on a metric draft', { family: 'JOURNEY', payload: null }],
  ])('refuses %s', async (_name, over) => {
    await expect(submission(over)).resolves.toMatch(
      /violates check constraint/,
    );
  });
});

const publication = async (over: Record<string, unknown>) => {
  row += 1;
  const draft = id(row);
  await submission({ id: draft });
  return insert('alumni_evidence_publications', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    submission_id: draft,
    family: 'WIRE_PREREQUISITE',
    subject_key: `KE:${row}`,
    version: 1,
    state: 'AVAILABLE',
    projection: '{"country_code":"KE"}',
    policy_version_ref: 'p',
    snapshot_at: '2026-01-01T00:00:00Z',
    expires_at: '2027-01-01T00:00:00Z',
    submitted_by: AUTHOR,
    published_by: id(5),
    currency: 'KES',
    ...over,
  });
};

describe('alumni_evidence_publications.projection version 1', () => {
  it('stores a wire publication with its currency in a typed column', async () => {
    await expect(publication({})).resolves.toBe('stored');
  });

  it.each([
    ['a currency in the projection', { projection: '{"currency":"KES"}' }],
    ['a wire publication without a currency', { currency: null }],
  ])('refuses %s', async (_name, over) => {
    await expect(publication(over)).resolves.toMatch(
      /violates check constraint/,
    );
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

describe('tvet_producer_submissions.payload version 1', () => {
  it('stores only the declared keys: the decoder drops any other', async () => {
    const stored = decodeProducerSubmission('placement_records', {
      ...common,
      attachmentId: id(21),
      partnerId: id(22),
      baseVersion: 0,
      withdrawn: false,
      amount: '1.00',
    }).input;
    for (const key of Object.keys(stored))
      expect(TVET_SUBMISSION_KEYS).toContain(key);
    row += 1;
    await expect(
      insert('tvet_producer_submissions', {
        id: id(row),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        family: 'competency_rule_versions',
        author_id: AUTHOR,
        payload: JSON.stringify(stored),
        request_digest: 'd',
      }),
    ).resolves.toBe('stored');
  });
});

describe('the registered extensions', () => {
  it.each([
    ['alumni_governed_policy_receipts.payload', POLICY_PAYLOAD_KEYS],
    ['alumni_evidence_submissions.payload', WIRE_DRAFT_KEYS],
    [
      'alumni_evidence_publications.projection',
      Object.values(EVIDENCE_PROJECTION_KEYS).flat(),
    ],
    ['tvet_producer_submissions.payload', TVET_SUBMISSION_KEYS],
  ])('%s declares the keys its writer keeps, none money', (column, keys) => {
    const entry = JSON_EXTENSION_REGISTRY.find((e) => e.column === column);
    expect([...(entry?.keys ?? [])].sort()).toEqual([...keys].sort());
    expect(entry?.keys.filter((key) => MONEY_KEY.test(key))).toEqual([]);
  });
});
