/**
 * US-11.1 independent test, through the runner's CLI entry point:
 * "Submit a research record that cites only a vendor blog for a continental
 * claim; the record validator rejects it and names the missing cohort fields;
 * a proposal marked ENABLED is rejected." Also covers FR-008 proposal
 * citation rules and the repository directory itself staying non-evidential.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  EVIDENCE_DIR_RELATIVE,
  checkEvidenceFiles,
  findRepoRoot,
  runEvidenceRecordsCli,
  sha256Hex,
  type EvidenceFile,
} from './evidence-records.cli';

const research = (overrides: Record<string, unknown> = {}) => ({
  schema: 'bp.country-evidence.v1',
  kind: 'RESEARCH_RECORD',
  id: 'fixture-research',
  evidential: true,
  status: 'EVIDENCED',
  claim_scope: { scope: 'SINGLE_COUNTRY', country_codes: ['SN'] },
  record: {
    cohort: { label: 'fixture cohort', country_codes: ['SN'] },
    recruitment: 'fixture recruitment',
    setting: 'fixture setting',
    devices: ['low-end Android'],
    languages: ['fr'],
    method: 'STRUCTURED_INTERVIEWS',
    limitations: ['this cohort only'],
    conflicts: [],
    approver: 'product owner',
    dated_at: '2026-09-30',
    source_kind: 'STRUCTURED_INTERVIEWS',
  },
  ...overrides,
});

const proposal = (refs: string[], status = 'PROPOSAL') => ({
  schema: 'bp.country-evidence.v1',
  kind: 'TARGET_PROFILE_PROPOSAL',
  id: 'fixture-proposal',
  evidential: true,
  status: 'PROPOSAL',
  record: {
    country_code: 'SN',
    cohort_label: 'fixture cohort',
    research_refs: refs,
    approver: 'product owner',
    approved_at: '2026-10-01',
    status,
  },
});

const asFile = (relName: string, body: unknown): EvidenceFile => ({
  relPath: `${EVIDENCE_DIR_RELATIVE}/${relName}`,
  bytes: Buffer.from(JSON.stringify(body)),
});

function withTempRepo(files: Record<string, unknown>): { root: string; dir: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-country-evidence-'));
  const dir = path.join(root, ...EVIDENCE_DIR_RELATIVE.split('/'));
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(files)) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, typeof body === 'string' ? body : JSON.stringify(body));
  }
  return { root, dir };
}

function run(cwd: string, argv: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const code = runEvidenceRecordsCli(argv, {
    cwd,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  });
  return { code, out, err };
}

describe('US-11.1 keep country and journey assumptions falsifiable', () => {
  const temps: string[] = [];
  afterAll(() => {
    for (const root of temps) fs.rmSync(root, { recursive: true, force: true });
  });
  const temp = (files: Record<string, unknown>) => {
    const made = withTempRepo(files);
    temps.push(made.root);
    return made;
  };

  it('rejects a vendor-blog continental record, naming the missing cohort fields, and an ENABLED proposal', () => {
    const vendorBlog = research({
      id: 'vendor-blog',
      claim_scope: { scope: 'CONTINENTAL' },
      record: { source_kind: 'VENDOR_BLOG', approver: 'x', dated_at: '2026-09-30' },
    });
    const { root } = temp({
      'research/vendor-blog.json': vendorBlog,
      'proposals/enabled.json': { ...proposal([], 'ENABLED'), status: 'ENABLED' },
    });
    const { code, err, out } = run(root);
    expect(code).toBe(1);
    const failing = err.join('\n');
    for (const rule of [
      'RESEARCH_RECORD.WEAK_SOURCE_CANNOT_CLOSE_MULTI_COUNTRY_CLAIM',
      'RESEARCH_RECORD.COHORT_MISSING',
      'RESEARCH_RECORD.RECRUITMENT_MISSING',
      'RESEARCH_RECORD.SETTING_MISSING',
      'RESEARCH_RECORD.DEVICES_MISSING',
      'RESEARCH_RECORD.LANGUAGES_MISSING',
      'RESEARCH_RECORD.LIMITATIONS_MISSING',
      'TARGET_PROFILE_PROPOSAL.PROPOSAL_LABELLED_ENABLED',
      'ENVELOPE.ENABLED_LABEL_REFUSED',
    ]) {
      expect(failing).toContain(rule);
    }
    expect(out[out.length - 1]).toMatch(/^country-evidence: 2 record\(s\), \d+ failing rule\(s\)$/);
  });

  it('accepts a proposal only when it cites an evidential, valid, digest-matched research record', () => {
    const researchFile = asFile('research/fixture-research.json', research());
    const ref = `${researchFile.relPath}@sha256:${sha256Hex(researchFile.bytes)}`;
    const ok = checkEvidenceFiles([researchFile, asFile('proposals/p.json', proposal([ref]))]);
    expect(ok.failures).toEqual([]);

    const wrongDigest = `${researchFile.relPath}@sha256:${'0'.repeat(64)}`;
    const missing = `${EVIDENCE_DIR_RELATIVE}/research/none.json@sha256:${'0'.repeat(64)}`;
    const outside = `docs/other/r.json@sha256:${'0'.repeat(64)}`;
    const bad = checkEvidenceFiles([
      researchFile,
      asFile('proposals/p.json', proposal([wrongDigest, missing, outside])),
    ]).failures.map((f) => f.rule);
    expect(bad).toEqual(
      expect.arrayContaining([
        'TARGET_PROFILE_PROPOSAL.REF_DIGEST_MISMATCH',
        'TARGET_PROFILE_PROPOSAL.REF_TARGET_MISSING',
        'TARGET_PROFILE_PROPOSAL.REF_OUTSIDE_EVIDENCE_DIR',
      ]),
    );
  });

  it('refuses a proposal that cites a non-evidential example', () => {
    const example = asFile(
      'research/example.json',
      research({ id: 'example', evidential: false, status: 'PROPOSAL', non_evidential_notice: 'not evidence' }),
    );
    const ref = `${example.relPath}@sha256:${sha256Hex(example.bytes)}`;
    const rules = checkEvidenceFiles([example, asFile('proposals/p.json', proposal([ref]))])
      .failures.map((f) => f.rule);
    expect(rules).toContain('TARGET_PROFILE_PROPOSAL.REF_TARGET_NOT_EVIDENTIAL');
  });

  it('fails malformed envelopes, duplicate ids and unparseable files', () => {
    const rules = checkEvidenceFiles([
      asFile('a.json', research()),
      asFile('b.json', research()),
      { relPath: `${EVIDENCE_DIR_RELATIVE}/c.json`, bytes: Buffer.from('{not json') },
      asFile('d.json', { ...research({ id: 'd' }), schema: 'other', kind: 'PERSONA' }),
      asFile('e.json', research({ id: 'e', evidential: false, status: 'EVIDENCED' })),
    ]).failures.map((f) => f.rule);
    expect(rules).toEqual(
      expect.arrayContaining([
        'ENVELOPE.ID_DUPLICATE',
        'ENVELOPE.NOT_JSON_OBJECT',
        'ENVELOPE.SCHEMA_UNKNOWN',
        'ENVELOPE.KIND_UNKNOWN',
        'ENVELOPE.NON_EVIDENTIAL_STATUS_NOT_PROPOSAL',
        'ENVELOPE.NON_EVIDENTIAL_NOTICE_MISSING',
      ]),
    );
  });

  it('refuses symbolic links instead of following them', () => {
    const { root, dir } = temp({ 'research/r.json': research() });
    fs.symlinkSync(path.join(dir, 'research/r.json'), path.join(dir, 'link.json'));
    const { code, err } = run(root);
    expect(code).toBe(1);
    expect(err.join('\n')).toContain('ENVELOPE.SYMLINK_REFUSED');
  });

  it('passes a directory of valid records and supports --dir', () => {
    const { root, dir } = temp({ 'research/r.json': research() });
    expect(run(root).code).toBe(0);
    expect(run(os.tmpdir(), ['--dir', dir]).code).toBe(0);
  });

  it('answers usage errors with exit 2 and a missing directory with exit 1', () => {
    expect(run(os.tmpdir(), ['--bogus']).code).toBe(2);
    const { root } = temp({});
    expect(run(root, ['--dir', path.join(root, 'nope')]).err).toEqual([
      `FAIL ${EVIDENCE_DIR_RELATIVE} EVIDENCE_DIR_MISSING`,
    ]);
  });

  // The canonical backend battery mounts backend/ only, so docs/ is absent
  // there; this case runs wherever the full checkout is present. The CI gate
  // for the directory is the runner itself (registration pending a clause).
  const repoRoot = findRepoRoot(__dirname);
  (repoRoot ? it : it.skip)('keeps the repository evidence directory valid and wholly non-evidential today', () => {
    const { code, err } = run(repoRoot as string);
    expect(err).toEqual([]);
    expect(code).toBe(0);
    const dir = path.join(repoRoot as string, ...EVIDENCE_DIR_RELATIVE.split('/'));
    const examples = fs.readdirSync(path.join(dir, 'examples')).filter((n) => n.endsWith('.json'));
    expect(examples.sort()).toEqual([
      'device-envelope.example.json',
      'journey-study.example.json',
      'profile-recovery-exercise.example.json',
      'research-record.example.json',
      'target-profile-proposal.example.json',
    ]);
    for (const name of examples) {
      const body = JSON.parse(fs.readFileSync(path.join(dir, 'examples', name), 'utf8'));
      expect(body.evidential).toBe(false);
      expect(body.status).toBe('PROPOSAL');
      expect(body.non_evidential_notice).toMatch(/NOT EVIDENCE/);
    }
  });
});
