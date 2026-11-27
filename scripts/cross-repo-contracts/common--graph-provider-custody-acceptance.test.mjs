// Moved from backend/src/common/graph-provider-custody-acceptance.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/common");
import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';
// ───────────────────────────────────────────── portal source scan
const REPO_ROOT = resolve(__dirname, '../../..');
function sourceFiles(dir, out = []) {
    // INV-VERIFY-002: a missing tree used to answer [] so the provider scan
    // below certified a surface it never read. Absence is now a failure.
    if (!existsSync(dir))
        throw new Error(`scanned only 0 entries: ${dir} does not exist`);
    const entries = readdirSync(dir);
    if (entries.length === 0) throw new Error(`scanned only 0 entries in ${dir}`);
    for (const name of entries) {
        const full = join(dir, name);
        if (statSync(full).isDirectory())
            sourceFiles(full, out);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
            out.push(full);
        }
    }
    return out;
}
/** Strip // and block comments so prose about removed code does not match. */
const codeOnly = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
it('BP-BLUEPRINT-0445-AC-001 portal integration code builds no provider authorization URL and makes no Bearer provider call', () => {
// Repository side: portal integration code builds no provider
// authorization URL and makes no Bearer call to a provider API.
const portal = join(REPO_ROOT, 'apps/portal/src');
const files = [
    ...sourceFiles(join(portal, 'integrations')),
    join(portal, 'lib/api/integrations.ts'),
].filter(existsSync);
expect(files.length).toBeGreaterThan(0);
const authorizeHost = /accounts\.google\.com\/o\/oauth2|login\.microsoftonline\.com\/[^'"`]*\/authorize|zoom\.us\/oauth\/authorize/;
const providerApi = /classroom\.googleapis\.com|graph\.microsoft\.com|api\.zoom\.us/;
const bearer = /Authorization['"]?\s*:\s*[`'"]Bearer/;
for (const file of files) {
    const code = codeOnly(readFileSync(file, 'utf8'));
    expect({ file, hit: authorizeHost.test(code) }).toEqual({
        file,
        hit: false,
    });
    expect({ file, hit: providerApi.test(code) && bearer.test(code) }).toEqual({ file, hit: false });
}
});
