import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findUnsupportedAvailabilityClaims } from './full-platform-coverage-claims.helper';

// Feature 61 PROPOSED-F61-FP-01..07: the unsigned full-platform release
// profile proposal. Host-only (gate [84], jest.repo-contract.config.js) because
// it reads docs/, outside the canonical backend mount. A missing proposal reads
// as empty text, so every clause fails on an assertion rather than on a load
// error.

const REPO_ROOT = join(__dirname, '..', '..', '..');
const PROFILE_PATH =
  'docs/evidence/proposals/full-platform-v1-proposal-DRAFT.md';
const REGISTER_PATH = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';

const read = (path: string): string => {
  const file = join(REPO_ROOT, path);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
};

const profile = read(PROFILE_PATH);

/** Body rows of the table under the `## ...` heading that ends in `title`. */
function table(title: string): string[][] {
  const section =
    profile
      .split(/^## /m)
      .find((part) => part.split('\n')[0].trim().endsWith(title)) ?? '';
  return section
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

const ticked = (cell: string): string[] =>
  [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]);

const listed = (cell: string): string[] => cell.match(/\bQ-\d+\b/g) ?? [];

const registerIds = read(REGISTER_PATH)
  .split('\n')
  .slice(1)
  .filter((line) => line !== '')
  .map((line) => line.split(',')[3]);

const rows = table('Requirement rows').map(
  ([id, state, outcome, questions, code]) => ({
    id: ticked(id ?? '')[0] ?? '',
    state: state ?? '',
    outcome: outcome ?? '',
    questions: listed(questions ?? ''),
    code: ticked(code ?? ''),
  }),
);
const row = (id: string) => rows.find((entry) => entry.id === id);

const questions = table('Owner questions').map(([id, text, named]) => ({
  id: id ?? '',
  text: text ?? '',
  rows: ticked(named ?? ''),
}));

/** Rows the profile must name beyond the three commercial prefixes. */
const DEPENDENCY_ROWS = [
  'BP-PRINCIPAL-BIND-001',
  'BP-EXPORT-GENERATE-001',
  'BP-EXPORT-RETRIEVE-001',
  'BP-COMMS-PROVIDER-CHANNEL-001',
];

describe('Feature 61 unsigned full-platform release profile', () => {
  it('FP-01 is an unapproved, unlisted, unsigned draft', () => {
    const fields = new Map(
      [...profile.matchAll(/^\| ([^|]+?) \| ([^|]+?) \|$/gm)].map((m) => [
        m[1],
        m[2],
      ]),
    );
    expect(fields.get('Status')).toBe('DRAFT, PROVISIONAL, unapproved');
    expect(fields.get('For')).toBe('The owner');
    expect(profile).toContain('is not a release profile');
    expect(fields.get('Activation state')).toBe('`NOT_LISTED`');
    expect(fields.get('Signature')).toBe('NONE');
    expect(profile).toContain('assigns no `catalogue_operation_id`');
    expect(profile).not.toMatch(/^Status:\s*SIGNED/m);
  });

  it('FP-02 carries every commercial and dependency row once, none enabled', () => {
    const required = [
      ...registerIds.filter((id) => /^BP-(SAAS|TENANT|PAYMENT)-/.test(id)),
      ...DEPENDENCY_ROWS,
    ];
    const ids = rows.map((entry) => entry.id);
    expect(ids.slice().sort()).toEqual(required.slice().sort());
    expect(registerIds).toEqual(expect.arrayContaining(ids));
    expect(
      rows.filter((e) => !['PROPOSED', 'NOT_ADDRESSED'].includes(e.state)),
    ).toEqual([]);
    for (const id of [
      'BP-SAAS-TRIAL-001',
      'BP-SAAS-CATALOG-001',
      'BP-SAAS-ACTIVATE-001',
      'BP-SAAS-RENEW-001',
      'BP-SAAS-PAST-DUE-001',
      'BP-SAAS-REACTIVATE-001',
      'BP-TENANT-PROVISION-001',
    ]) {
      expect([id, row(id)?.state]).toEqual([id, 'PROPOSED']);
    }
  });

  it('FP-02 lists every row a term names as a proposed row', () => {
    const terms = new Map(
      table('Trial and payment terms').map(([id, , , named]) => [
        id,
        ticked(named ?? ''),
      ]),
    );
    for (const [term, named] of terms) {
      expect([
        term,
        named.filter((id) => row(id)?.state !== 'PROPOSED'),
      ]).toEqual([term, []]);
    }
    for (const term of ['T-04', 'T-09', 'T-10']) {
      expect([term, terms.get(term)]).toEqual([
        term,
        expect.arrayContaining(['BP-COMMS-PROVIDER-CHANNEL-001']),
      ]);
    }
  });

  it('FP-03 cites a defined source with a stated authority for every term', () => {
    const sources = new Map(
      table('Sources').map(([id, , authority]) => [id, authority ?? '']),
    );
    expect(sources.get('S-ORDER-1222')).toContain('direction, not a signature');
    expect([...sources.values()].filter((authority) => !authority)).toEqual([]);

    const terms = table('Trial and payment terms');
    expect(terms.length).toBeGreaterThan(0);
    for (const [term, , source] of terms) {
      const cited = (source ?? '').split(',').map((entry) => entry.trim());
      expect([term, cited.filter((id) => !sources.has(id))]).toEqual([
        term,
        [],
      ]);
    }
    const values = terms.map(([, value]) => value).join('\n');
    for (const expected of [
      '30 days',
      'KES 100 per term',
      'KES 7,500',
      'USD 0.80 per term',
      'USD 60 per term',
      'USD 2 per month',
      'USD 100 per month',
      '14 days',
      '7, 3 and 1 days',
    ]) {
      expect(values).toContain(expected);
    }
  });

  it('FP-04 lists every known conflict and each named row cites it', () => {
    const named = (needle: string) =>
      questions.filter((q) => q.text.includes(needle)).map((q) => q.id);
    const cites = (rowId: string, ids: string[]) =>
      ids.some((id) => row(rowId)?.questions.includes(id));
    expect(cites('BP-SAAS-TRIAL-001', named('OWNER-COMMERCIAL-001'))).toBe(
      true,
    );
    expect(cites('BP-SAAS-CATALOG-001', named('OWNER-COMMERCIAL-001'))).toBe(
      true,
    );
    expect(cites('BP-SAAS-PAST-DUE-001', named('FR-009'))).toBe(true);
    expect(cites('BP-SAAS-TRIAL-001', named('FR-012'))).toBe(true);

    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      for (const id of question.rows) {
        expect([question.id, id, row(id)?.questions]).toEqual([
          question.id,
          id,
          expect.arrayContaining([question.id]),
        ]);
      }
    }
    for (const entry of rows) {
      for (const id of entry.questions) {
        const question = questions.find((q) => q.id === id);
        expect([entry.id, id, question?.rows]).toEqual([
          entry.id,
          id,
          expect.arrayContaining([entry.id]),
        ]);
      }
    }
  });

  it('FP-05 cites only code that exists at this revision', () => {
    expect(row('BP-SAAS-TRIAL-001')?.code).toContain(
      'backend/src/tenancy-lifecycle/tenant-trial.service.ts',
    );
    expect(row('BP-PAYMENT-RECONCILE-001')?.code).toContain(
      'backend/src/subscriptions/lifecycle/saas-collection.service.ts',
    );
    const paths = ticked(profile).filter((token) =>
      /^(backend|apps|supabase|features|docs)\/[^ *<>]+$/.test(token),
    );
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !existsSync(join(REPO_ROOT, path)))).toEqual(
      [],
    );
  });

  it('FP-06 makes no availability claim while nothing is enabled', () => {
    expect(profile.length).toBeGreaterThan(0);
    expect(
      findUnsupportedAvailabilityClaims(
        [{ source: PROFILE_PATH, text: profile }],
        [],
      ),
    ).toEqual([]);
  });

  it('FP-07 gives every register row it does not list a disabled default', () => {
    const fields = new Map(
      table('Every other register row').map(([name, value]) => [name, value]),
    );
    expect(fields.get('Default state')).toBe('`NOT_ADDRESSED`');
    expect(fields.get('Applies to')).toBe(
      'Every register row that section 4 does not list',
    );
    expect(fields.get('Effect')).toBe('Stays disabled');
    expect(profile).not.toContain('are not partitioned');
  });
});
