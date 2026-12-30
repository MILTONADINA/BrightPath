// INV-VERIFY-001: execute real shell control flow; proof text is not evidence.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// These are test doubles, not checker results. Every non-target command is
// inert, including gate [6]'s build, and no repository executable is on PATH.
const commandStub = `#!/bin/bash
if [ "$1" = floor ]; then
  if [ "$BP_PROOF" != "$2" ]; then exit 0; fi
elif [ "$1" = "$BP_CHECKER" ]; then
  if [ "\${2:-}" != --selftest ]; then
    printf 'checker\\n' >> "$BP_TRACE"
    exit 0
  fi
  if [ "$BP_PROOF" != --selftest ]; then exit 0; fi
else
  exit 0
fi
printf 'proof\\n' >> "$BP_TRACE"
exit "$BP_PROOF_EXIT"
`;

export function assertRemovalProofExecutes(gateText, gate, checker, proof, t) {
  // Slice the unmodified shell source, retaining continuations, conditionals,
  // comments and heredocs. The inventory parser's joined text is not executed.
  const blocks = [...gateText.matchAll(/^hr;\s*echo\s+"\[([^\]]+)\]/gm)];
  const index = blocks.findIndex((block) => block[1] === gate);
  assert.ok(index >= 0, 'the existing gate must remain');
  const section = gateText.slice(blocks[index].index, blocks[index + 1]?.index);
  const root = mkdtempSync(join(tmpdir(), 'brightpath-gate-execution-'));
  try {
    const bin = join(root, 'bin');
    const backendBin = join(root, 'backend/node_modules/.bin');
    mkdirSync(bin);
    mkdirSync(backendBin, { recursive: true });
    const stub = join(bin, 'node');
    writeFileSync(stub, commandStub, { mode: 0o755 });
    for (const path of [join(bin, 'npm'), join(backendBin, 'prisma')]) {
      writeFileSync(path, '#!/bin/bash\nexit 0\n', { mode: 0o755 });
    }
    const runs = [37, 0].map((proofExit) => {
      const tracePath = join(root, `trace-${proofExit}`);
      writeFileSync(tracePath, '');
      const result = spawnSync(
        '/bin/bash',
        [
          '-c',
          `set -uo pipefail
fail=0
hr() { :; }
node_test_floor() { "$BP_STUB" floor "$2"; }
${section}
exit "$fail"
`,
        ],
        {
          cwd: root,
          // Deliberately do not inherit application credentials or shell hooks.
          env: {
            PATH: `${bin}:/usr/bin:/bin`,
            BP_STUB: stub,
            BP_CHECKER: checker,
            BP_PROOF: proof,
            BP_PROOF_EXIT: String(proofExit),
            BP_TRACE: tracePath,
          },
          encoding: 'utf8',
          timeout: 10_000,
          maxBuffer: 2 * 1024 * 1024,
        }
      );
      const trace = readFileSync(tracePath, 'utf8').trim().split('\n').filter(Boolean);
      t.diagnostic(
        `execution gate=[${gate}] checker=${checker} proof_exit=${proofExit} ` +
          `section_exit=${result.status} trace=${trace.join(',') || '<empty>'}`
      );
      return { result, trace, proofExit };
    });
    for (const { result, trace, proofExit } of runs) {
      assert.ifError(result.error);
      assert.equal(result.signal, null);
      assert.equal(
        result.status,
        proofExit === 0 ? 0 : 1,
        `${checker}: ${proofExit === 0 ? 'a successful' : 'a failing'} removal proof must ` +
          `${proofExit === 0 ? 'let the gate section pass' : 'make the gate section fail'}\n` +
          result.stdout +
          result.stderr
      );
      assert.deepEqual(
        trace,
        ['proof', 'checker'],
        `${checker}: removal proof must execute exactly once before its checker`
      );
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
