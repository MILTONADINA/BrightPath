// Repository entry point; the build-owned implementation ships in backend/.
// `--selftest` (INV-VERIFY-001) drives the backend detector itself over hostile
// synthetic sources and a throwaway source tree before the real tree is read.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  runFirstReleaseNoEdge,
  firstReleaseEdgeFindings,
  checkFirstReleaseNoEdge,
} from '../backend/scripts/check-first-release-no-edge.mjs';
export {
  firstReleaseEdgeFindings,
  checkFirstReleaseNoEdge,
} from '../backend/scripts/check-first-release-no-edge.mjs';

const LEGACY = 'queues/provisioning-attempt-reconciliation.helper.ts';
const LEGACY_SOURCE =
  "export async function deliverPendingAccountSetup(client) { refuseFirstReleaseEdgeOperation(); return client.functions.invoke('send-invitation-email'); }";

/** Hostile cases: each must be caught by the real detector; the clean cases must stay clean. */
export function selftest() {
  const failures = [];
  const expect = (name, ok) => ok || failures.push(name);
  const finds = (name, path, text, message) =>
    expect(
      name,
      firstReleaseEdgeFindings(path, text).some((f) => message.test(f))
    );
  const clean = (name, path, text) =>
    expect(name, firstReleaseEdgeFindings(path, text).length === 0);

  finds(
    'an enabled SDK invoke is a violation',
    'enabled.ts',
    "export async function run(client) { return client.functions.invoke('send-sms'); }",
    /Edge-capable invoke outside disabled/
  );
  finds(
    'a destructured invoke alias is a violation',
    'enabled.ts',
    "const { invoke } = client.functions; invoke('send-sms');",
    /Edge client access outside disabled/
  );
  finds(
    'bracket functions access is a violation',
    'enabled.ts',
    "const f = client['functions'];",
    /Edge client access outside disabled/
  );
  finds(
    'a bracket invoke is a violation',
    'enabled.ts',
    "client.functions['invoke']('send-whatsapp');",
    /Edge-capable invoke outside disabled/
  );
  finds(
    'a raw Edge URL string is a violation',
    'enabled.ts',
    "fetch('https://example.test/functions/v1/send-sms');",
    /raw Edge URL/
  );
  finds(
    'a raw Edge URL template is a violation',
    'enabled.ts',
    'fetch(`${base}/functions/v1/${name}`);',
    /raw Edge URL/
  );
  finds(
    'a legacy file without its refusal is a violation',
    LEGACY,
    LEGACY_SOURCE.replace('refuseFirstReleaseEdgeOperation();', ''),
    /must refuse before any effect or read/
  );
  finds(
    'a second invoke in a legacy file is a violation',
    LEGACY,
    LEGACY_SOURCE.replace('return ', "await client.functions.invoke('send-sms'); return "),
    /legacy invoke count changed/
  );
  clean('a comment naming functions/v1 is clean', 'enabled.ts', '// functions/v1\nconst note = 1;');
  clean('an object-input AiClient invoke is clean', 'enabled.ts', "ai.invoke({ prompt: 'x' });");
  clean('a legacy file behind its exact refusal is clean', LEGACY, LEGACY_SOURCE);

  const root = mkdtempSync(join(tmpdir(), 'brightpath-no-edge-selftest-'));
  try {
    expect(
      'an empty source walk is a violation',
      checkFirstReleaseNoEdge(root).findings.includes('empty backend source walk')
    );
    mkdirSync(join(root, 'nested'), { recursive: true });
    writeFileSync(
      join(root, 'nested/enabled.ts'),
      "export const run = (client) => client.functions.invoke('send-sms');"
    );
    const walked = checkFirstReleaseNoEdge(root);
    expect(
      'a hostile module deep in the tree is found by the walk',
      walked.scanned === 1 &&
        walked.findings.some((f) => /^nested\/enabled\.ts: .*outside disabled/.test(f))
    );
  } catch (error) {
    failures.push(`fixture error: ${error.message}`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  return failures;
}

const SELFTEST_CASES = 13;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) {
    const failures = selftest();
    for (const f of failures) console.error(`first-release-no-edge: SELFTEST FAIL ${f}`);
    if (failures.length) process.exit(1);
    console.log(`first-release-no-edge: SELFTEST PASS ${SELFTEST_CASES} hostile cases classified`);
    process.exit(0);
  }
  runFirstReleaseNoEdge();
}
