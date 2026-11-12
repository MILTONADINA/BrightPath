#!/usr/bin/env node
/**
 * Release check for in-product (portal) copy claims (feature 08 FR-007,
 * INV-TRUTH-028, INV-TRUTH-042, LB-08-PUBLIC-TEXT).
 *
 * Scans every portal translation catalogue (src/i18n/languages/<lng>/*.json)
 * and every pricing/plan/subscription component or page for country, locale
 * and provider availability claims, and compares them with the committed
 * reviewed profile-claims artifact
 * (src/lib/in-product-claims/claims-artifact.ts). The artifact is the only
 * input of authority: there is no override flag. With no artifact every claim
 * is unsupported (deny by default).
 *
 * Exit codes: 0 no unsupported claim; 1 at least one unsupported claim (block
 * release); 2 the check could not run (treat as a block as well).
 *
 * Usage (from apps/portal): node scripts/check-in-product-claims.mjs [--json]
 * Not registered as a CI gate here; registration happens at merge time under
 * INV-TRUTH-042 (gate [41] needs the clause).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const PORTAL_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOGUE_ROOT = join(PORTAL_ROOT, 'src', 'i18n', 'languages');
const SOURCE_ROOTS = [join(PORTAL_ROOT, 'src', 'components'), join(PORTAL_ROOT, 'src', 'pages')];
const PRICING_NAME = /(pric|plan|subscri|billing|tier)/i;
const SOURCE_EXT = /\.(tsx?|jsx?)$/;
const TEST_FILE = /\.(test|spec)\.[jt]sx?$|__tests__|__mocks__/;
const MAX_FILES = 20000;
const MAX_PRINTED = 200;

function walk(root, visit, budget = { left: MAX_FILES }) {
  let names;
  try {
    names = readdirSync(root);
  } catch {
    return;
  }
  for (const name of names.sort()) {
    if (budget.left <= 0) throw new Error(`more than ${MAX_FILES} files under ${root}`);
    const path = join(root, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, visit, budget);
    else {
      budget.left -= 1;
      visit(path);
    }
  }
}

function repoPath(path) {
  return relative(join(PORTAL_ROOT, '..', '..'), path).split(sep).join('/');
}

/** A pricing/plan source: the file name or any directory under src names it. */
function isPricingSource(path) {
  if (!SOURCE_EXT.test(path) || TEST_FILE.test(path)) return false;
  return relative(join(PORTAL_ROOT, 'src'), path).split(sep).some((part) => PRICING_NAME.test(part));
}

async function main() {
  const asJson = process.argv.includes('--json');
  const claims = await tsImport('../src/lib/in-product-claims/index.ts', import.meta.url);
  const entries = [];
  let catalogues = 0;
  let sources = 0;

  walk(CATALOGUE_ROOT, (path) => {
    if (!path.endsWith('.json')) return;
    catalogues += 1;
    entries.push(...claims.flattenCatalogue(repoPath(path), JSON.parse(readFileSync(path, 'utf8'))));
  });
  for (const root of SOURCE_ROOTS) {
    walk(root, (path) => {
      if (!isPricingSource(path)) return;
      sources += 1;
      entries.push(...claims.extractSourceCopy(repoPath(path), readFileSync(path, 'utf8')));
    });
  }
  if (catalogues === 0) throw new Error(`no translation catalogue found under ${CATALOGUE_ROOT}`);

  const artifact = claims.parseProfileClaimsArtifact(claims.REVIEWED_PROFILE_CLAIMS_ARTIFACT);
  const unsupported = claims.findUnsupportedInProductClaims(entries);

  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        {
          artifact: artifact ? { profile_key: artifact.profile_key, profile_version: artifact.profile_version } : null,
          catalogues,
          sources,
          entries: entries.length,
          unsupported,
        },
        null,
        2,
      )}\n`,
    );
  } else {
    const label = artifact
      ? `${artifact.profile_key} v${artifact.profile_version} (reviewed by ${artifact.reviewed_by})`
      : 'none (deny by default: every claim is unsupported)';
    console.log(`in-product claims: artifact ${label}`);
    console.log(`scanned ${catalogues} catalogues, ${sources} pricing/plan sources, ${entries.length} copy entries`);
    for (const u of unsupported.slice(0, MAX_PRINTED)) {
      console.log(`UNSUPPORTED ${u.dimension}:${u.subject} "${u.match}" at ${u.source} [${u.key}]`);
    }
    if (unsupported.length > MAX_PRINTED) {
      console.log(`... ${unsupported.length - MAX_PRINTED} more (run with --json for the full list)`);
    }
    console.log(
      unsupported.length === 0
        ? 'PASS: no unsupported country, locale or provider claim in portal copy'
        : `FAIL: ${unsupported.length} unsupported in-product claim(s); withdraw the copy or evidence the cell in the reviewed artifact (INV-TRUTH-028)`,
    );
  }
  process.exitCode = unsupported.length === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(`check-in-product-claims: could not run: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
});
