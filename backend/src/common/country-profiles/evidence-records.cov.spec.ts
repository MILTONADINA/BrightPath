import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  EVIDENCE_DIR_RELATIVE,
  MAX_EVIDENCE_FILES,
  MAX_EVIDENCE_FILE_BYTES,
  checkEvidenceFiles,
  findRepoRoot,
  loadEvidenceFiles,
  sha256Hex,
  type EvidenceFile,
} from './evidence-records.cli';

const file = (relPath: string, body: unknown): EvidenceFile => ({
  relPath,
  bytes: Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)),
});
const base = (over: Record<string, unknown> = {}) => ({
  schema: 'bp.country-evidence.v1',
  kind: 'RESEARCH_RECORD',
  id: 'rec-1',
  evidential: false,
  status: 'PROPOSAL',
  non_evidential_notice: 'fixture only',
  record: {},
  ...over,
});
const rules = (files: EvidenceFile[]) =>
  checkEvidenceFiles(files).failures.map((f) => f.rule);

describe('evidence records runner coverage gaps', () => {
  it('rejects malformed envelope identity, flags and status', () => {
    const r = rules([
      file(
        'a.json',
        base({ id: 'Bad Id', evidential: 'yes', status: 'BOGUS', record: 5 }),
      ),
    ]);
    expect(r).toEqual(
      expect.arrayContaining([
        'ENVELOPE.ID_INVALID',
        'ENVELOPE.EVIDENTIAL_NOT_BOOLEAN',
        'ENVELOPE.STATUS_INVALID',
        'ENVELOPE.RECORD_NOT_AN_OBJECT',
      ]),
    );
  });

  it('refuses phone-shaped values but only scans strings to a bounded depth', () => {
    expect(
      rules([file('a.json', base({ note: 'call +254 712 345 678' }))]),
    ).toContain('ENVELOPE.PHONE_SHAPED_VALUE');
    let deep: unknown = 'call +254 712 345 678';
    for (let i = 0; i < 20; i++) deep = { n: deep };
    expect(rules([file('a.json', base({ deep }))])).not.toContain(
      'ENVELOPE.PHONE_SHAPED_VALUE',
    );
  });

  it('resolves evidential proposal research refs and reports bad targets', () => {
    const wrongKind = file(
      `${EVIDENCE_DIR_RELATIVE}/journey.json`,
      base({ id: 'j-1', kind: 'JOURNEY_STUDY' }),
    );
    const invalidResearch = file(
      `${EVIDENCE_DIR_RELATIVE}/research.json`,
      base({ id: 'r-1', evidential: true, status: 'PROPOSAL', record: {} }),
    );
    const ref = (f: EvidenceFile) =>
      `${f.relPath}@sha256:${sha256Hex(f.bytes)}`;
    const proposal = file(
      `${EVIDENCE_DIR_RELATIVE}/proposal.json`,
      base({
        id: 'p-1',
        kind: 'TARGET_PROFILE_PROPOSAL',
        evidential: true,
        record: {
          research_refs: ['not-a-ref', ref(wrongKind), ref(invalidResearch)],
        },
      }),
    );
    const r = rules([wrongKind, invalidResearch, proposal]);
    expect(r).toEqual(
      expect.arrayContaining([
        'TARGET_PROFILE_PROPOSAL.REF_TARGET_NOT_RESEARCH',
        'TARGET_PROFILE_PROPOSAL.REF_TARGET_INVALID',
      ]),
    );
  });
});

describe('evidence file loading coverage gaps', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'evidence-'));
    mkdirSync(join(root, EVIDENCE_DIR_RELATIVE), { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const dir = () => join(root, EVIDENCE_DIR_RELATIVE);

  it('stops at the file-count limit', () => {
    for (let i = 0; i < MAX_EVIDENCE_FILES + 1; i++)
      writeFileSync(join(dir(), `f${String(i).padStart(4, '0')}.json`), '{}');
    const loaded = loadEvidenceFiles(root, dir());
    expect(loaded.files).toHaveLength(MAX_EVIDENCE_FILES);
    expect(loaded.failures.map((f) => f.rule)).toEqual([
      'ENVELOPE.TOO_MANY_FILES',
    ]);
  });

  it('refuses oversized files and keeps loading the rest', () => {
    writeFileSync(
      join(dir(), 'big.json'),
      'x'.repeat(MAX_EVIDENCE_FILE_BYTES + 1),
    );
    writeFileSync(join(dir(), 'ok.json'), '{}');
    const loaded = loadEvidenceFiles(root, dir());
    expect(loaded.failures.map((f) => f.rule)).toEqual([
      'ENVELOPE.FILE_TOO_LARGE',
    ]);
    expect(loaded.files.map((f) => f.relPath)).toEqual([
      `${EVIDENCE_DIR_RELATIVE}/ok.json`,
    ]);
  });

  it('finds the repository root only when an ancestor holds the evidence directory', () => {
    expect(findRepoRoot(join(dir()))).toBe(root);
    const lonely = mkdtempSync(join(tmpdir(), 'no-evidence-'));
    try {
      expect(findRepoRoot(lonely)).toBeNull();
    } finally {
      rmSync(lonely, { recursive: true, force: true });
    }
  });
});
