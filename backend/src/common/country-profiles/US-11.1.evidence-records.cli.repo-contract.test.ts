import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  EVIDENCE_DIR_RELATIVE,
  findRepoRoot,
  runEvidenceRecordsCli,
} from './evidence-records.cli';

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
  const repoRoot = findRepoRoot(__dirname);
  it('keeps the repository evidence directory valid and wholly non-evidential today', () => {
    const { code, err } = run(repoRoot as string);
    expect(err).toEqual([]);
    expect(code).toBe(0);
    const dir = path.join(
      repoRoot as string,
      ...EVIDENCE_DIR_RELATIVE.split('/'),
    );
    const examples = fs
      .readdirSync(path.join(dir, 'examples'))
      .filter((n) => n.endsWith('.json'));
    expect(examples.sort()).toEqual([
      'device-envelope.example.json',
      'journey-study.example.json',
      'profile-recovery-exercise.example.json',
      'research-record.example.json',
      'target-profile-proposal.example.json',
    ]);
    for (const name of examples) {
      const body = JSON.parse(
        fs.readFileSync(path.join(dir, 'examples', name), 'utf8'),
      );
      expect(body.evidential).toBe(false);
      expect(body.status).toBe('PROPOSAL');
      expect(body.non_evidential_notice).toMatch(/NOT EVIDENCE/);
    }
  });
});
