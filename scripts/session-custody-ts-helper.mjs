/**
 * session-custody-ts-helper.mjs - loads the feature 34 credential-authority
 * helper (backend/src/common/session-custody/credential-authority.helper.ts)
 * into a Node script WITHOUT copying its policy logic (FR-002, FR-003).
 *
 * The helper is import-free and pure, so a single TypeScript transpile of the
 * one file yields the exact functions the backend compiles. The transpiler is
 * the backend's own pinned `typescript` package (no network, no install).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CREDENTIAL_AUTHORITY_HELPER =
  'backend/src/common/session-custody/credential-authority.helper.ts';

let cached;

/** Returns the transpiled module namespace of credential-authority.helper.ts. */
export async function loadCredentialAuthorityHelper() {
  if (cached) return cached;
  const ts = createRequire(path.join(REPO_ROOT, 'backend', 'package.json'))('typescript');
  const source = readFileSync(path.join(REPO_ROOT, CREDENTIAL_AUTHORITY_HELPER), 'utf8');
  if (/^\s*import\s/m.test(source)) {
    // The loader evaluates one file; an import would silently need a bundler.
    throw new Error(`CUSTODY_HELPER_UNLOADABLE ${CREDENTIAL_AUTHORITY_HELPER}: helper must stay import-free`);
  }
  const { outputText } = ts.transpileModule(source, {
    fileName: CREDENTIAL_AUTHORITY_HELPER,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  cached = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
  return cached;
}
