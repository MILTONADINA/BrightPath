#!/usr/bin/env node
/**
 * Run the portal's Vite build and fail closed on module-linkage diagnostics.
 *
 * Rollup reports namespace-member misses as warnings, so Vite can emit a
 * successful bundle that calls `undefined` at runtime. Advisory warnings about
 * chunking remain visible and non-fatal; missing exports and unresolved imports
 * are not deployable output.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const portalRoot = resolve(repoRoot, 'apps/portal');
const viteEntrypoint = resolve(portalRoot, 'node_modules/vite/bin/vite.js');
const ANSI = /\x1B\[[0-?]*[ -/]*[@-~]/g;

const ACTIONABLE_LINKAGE_PATTERNS = [
  {
    code: 'MISSING_EXPORT',
    expression: /[^\r\n]*["'`][^"'`\r\n]+["'`]\s+is not exported by\s+["'`][^"'`\r\n]+["'`][^\r\n]*/gi,
  },
  {
    code: 'UNRESOLVED_IMPORT',
    expression: /[^\r\n]*(?:Rollup\s+failed to resolve import|failed to resolve import|could not resolve (?:entry module|import)|is imported by[^\r\n]*but could not be resolved)[^\r\n]*/gi,
  },
];

export function findActionablePortalBuildDiagnostics(transcript) {
  const clean = transcript.replace(ANSI, '');
  const findings = [];
  for (const { code, expression } of ACTIONABLE_LINKAGE_PATTERNS) {
    expression.lastIndex = 0;
    for (const match of clean.matchAll(expression)) {
      findings.push({ code, message: match[0].trim() });
    }
  }
  return findings.filter(
    (finding, index) =>
      findings.findIndex(
        (candidate) =>
          candidate.code === finding.code && candidate.message === finding.message,
      ) === index,
  );
}

function write(stream, chunk) {
  if (stream && typeof stream.write === 'function') stream.write(chunk);
}

export async function runPortalProductionBuild(options = {}) {
  const {
    buildArgs = [],
    command = process.execPath,
    commandArgs = [
      '--max-old-space-size=8192',
      viteEntrypoint,
      'build',
      ...buildArgs,
    ],
    cwd = portalRoot,
    env = process.env,
    stdout = process.stdout,
    stderr = process.stderr,
  } = options;

  return new Promise((resolveResult) => {
    let stdoutTranscript = '';
    let stderrTranscript = '';
    let settled = false;
    const child = spawn(command, commandArgs, {
      cwd,
      env,
      stdio: ['inherit', 'pipe', 'pipe'],
    });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolveResult(result);
    };
    const transcript = () => `${stdoutTranscript}\n${stderrTranscript}`;
    const capture = (stream, append) => (chunk) => {
      append(chunk.toString());
      write(stream, chunk);
    };
    child.stdout.on('data', capture(stdout, (text) => { stdoutTranscript += text; }));
    child.stderr.on('data', capture(stderr, (text) => { stderrTranscript += text; }));
    child.on('error', (error) => {
      write(stderr, `FAIL: portal build could not start: ${error.message}\n`);
      finish({ status: 1, diagnostics: [], transcript: transcript() });
    });
    child.on('close', (code, signal) => {
      if (settled) return;
      if (signal || !Number.isInteger(code)) {
        write(stderr, `FAIL: portal build terminated by ${signal ?? 'an unknown cause'}.\n`);
        finish({ status: 1, diagnostics: [], transcript: transcript() });
        return;
      }
      if (code !== 0) {
        finish({ status: code, diagnostics: [], transcript: transcript() });
        return;
      }
      const combinedTranscript = transcript();
      const diagnostics = findActionablePortalBuildDiagnostics(combinedTranscript);
      if (diagnostics.length > 0) {
        write(
          stderr,
          `FAIL: portal build emitted ${diagnostics.length} fatal module-linkage warning(s):\n`,
        );
        for (const diagnostic of diagnostics) {
          write(stderr, `  [${diagnostic.code}] ${diagnostic.message}\n`);
        }
        finish({ status: 1, diagnostics, transcript: combinedTranscript });
        return;
      }
      finish({ status: 0, diagnostics: [], transcript: combinedTranscript });
    });
  });
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (invokedPath === import.meta.url) {
  const result = await runPortalProductionBuild({ buildArgs: process.argv.slice(2) });
  process.exitCode = result.status;
}
