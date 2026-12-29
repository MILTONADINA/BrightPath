// Disposable signing repositories for item OWNER-CELLS-ROW17 (INV-AUTHZ-323
// method: the 12-18 packet's and the signing tool's). Real signing code, a
// throwaway repository and a throwaway key standing in for the owner's; the
// owner's key is never read. The fixture always starts from the PRE-SIGNATURE
// state of the packet, so the tests keep their meaning after the real signature.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signingFixture } from './owner-signing-fixture.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ITEM = 'OWNER-CELLS-ROW17';
export const PACKET = 'docs/evidence/owner-cells-packet-20261223';
export const DRAFT = `${PACKET}/OWNER-CELLS-ROW17.draft.md`;
export const PATCH = `${PACKET}/cells.patch`;
export const REBIND = `${PACKET}/rebind.patch`;
export const PIN_HELPER = `${PACKET}/refresh-coverage-pin.py`;
export const LEDGER_HELPER = 'docs/evidence/owner-cells-packet-20261218/refresh-register-pin.py';
export const COMPLETE = `${PACKET}/complete-packet.py`;
export const VERIFIER = `${PACKET}/verify-owner-commit.py`;
export const APPLY = `${PACKET}/apply-after-owner-decision.sh`;
export const SCRIPT = 'scripts/sign-owner-receipt.py';
export const RECEIPT = 'docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md';
export const REGISTER = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';
export const CATALOGUE = 'backend/src/locale-policy/locale-policy-operations.catalogue.ts';
export const EVIDENCE_LINE = /^- EVIDENCE-DEGRADED-PORTAL: .*$/m;
export const MISSING_LINE = '- EVIDENCE-DEGRADED-PORTAL: MISSING';
export const STAND_IN = 'apps/portal/src/pages/settings/locale-policy/STAND-IN.degraded.test.tsx';
/** The filled evidence line: the test and the dev commit that holds it. */
export const evidenceLine = (path, commit) =>
  `- EVIDENCE-DEGRADED-PORTAL: \`${path}\` at dev commit \`${commit}\``;
export const ACCEPT_PHRASE = 'ACCEPT OWNER CELLS ROW 17';
export const REJECT_PHRASE = 'REJECT OWNER CELLS ROW 17';

export const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !name.startsWith('GIT_') && !name.startsWith('CLAUDECODE') && !name.startsWith('CLAUDE_CODE_')));
env.PYTHONDONTWRITEBYTECODE = '1';
env.LC_ALL = 'C';

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const PIN_LINE = /^ROW17_DRAFT_SHA256 = "[0-9a-f]{64}"$/m;

export function row17Fixture({ filled = true } = {}) {
  const s = signingFixture([DRAFT, PATCH, REBIND, PIN_HELPER, LEDGER_HELPER, COMPLETE, VERIFIER, APPLY,
    'scripts/owner-cells-accept.py', REGISTER]);
  const at = (path) => join(s.repo, path);
  const read = (path) => readFileSync(at(path), 'utf8');
  const write = (path, text) => {
    mkdirSync(dirname(at(path)), { recursive: true });
    writeFileSync(at(path), text);
  };
  // The real tree has other receipts there; the tool refuses a missing parent.
  mkdirSync(at(dirname(RECEIPT)), { recursive: true });
  // Added here: signingFixture creates `backend/` itself and refuses an existing one.
  write(CATALOGUE, readFileSync(join(ROOT, CATALOGUE), 'utf8'));
  s.git('add', '-A');
  if (spawnSync('git', ['apply', '--reverse', '--check', PATCH], { cwd: s.repo, env }).status === 0) {
    s.git('apply', '--reverse', PATCH);
  }
  const repin = () => write(SCRIPT, read(SCRIPT).replace(PIN_LINE,
    `ROW17_DRAFT_SHA256 = "${sha256(readFileSync(at(DRAFT)))}"`));
  write(DRAFT, read(DRAFT).replace(EVIDENCE_LINE, MISSING_LINE));
  repin();
  const commit = (message, ...flags) => {
    s.git('add', '-A');
    s.git('commit', '-q', ...flags, '-m', message);
  };
  // There is no remote: `origin/dev` is a ref the test moves by hand.
  const onDev = (commit) => s.git('update-ref', 'refs/remotes/origin/dev', commit);
  if (filled) {
    write(STAND_IN, "import SubjectVersionsPage from './SubjectVersionsPage';\n");
    commit('fixture: the degraded test merged to dev');
    const devCommit = s.git('rev-parse', 'HEAD');
    onDev(devCommit);
    execFileSync('python3', [at(COMPLETE), STAND_IN, devCommit], { cwd: s.repo, env });
  }
  s.git('add', '-A');
  s.git('commit', '-q', '--allow-empty', '-m', 'fixture: the packet before any owner decision');
  const run = (args) => spawnSync('python3', [at(SCRIPT), ...args], { cwd: s.repo, env, encoding: 'utf8', input: '' });
  const sign = (mode) => s.sign(SCRIPT, [ITEM, mode], mode === 'ACCEPT' ? ACCEPT_PHRASE : REJECT_PHRASE);
  const state = () => [s.git('rev-parse', 'HEAD'), s.git('status', '--porcelain=v1', '--untracked-files=all'),
    existsSync(at(RECEIPT)), sha256(readFileSync(at(REGISTER))), sha256(readFileSync(at(CATALOGUE)))];
  // The gate's own checkout: a second clone held at the commit that stands for origin/dev.
  const dev = s.git('rev-parse', 'HEAD');
  const anchor = join(dirname(s.repo), 'anchor');
  execFileSync('git', ['clone', '-q', s.repo, anchor], { env });
  const inAnchor = (...args) => execFileSync('git', args, { cwd: anchor, env, encoding: 'utf8' }).trim();
  inAnchor('checkout', '-q', '--detach', dev);
  inAnchor('update-ref', 'refs/remotes/origin/dev', dev);
  return { ...s, at, read, write, repin, commit, onDev, run, sign, state, dev, anchor, inAnchor };
}
