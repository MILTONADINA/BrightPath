#!/usr/bin/env node
/** INV-VERIFY-097: verbatim inputs for the backend-only canonical Jest mount. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DESTINATION = 'backend/test/fixtures/canonical-mount';
export const INPUTS = Object.freeze([
  'supabase/migrations/20260906020000_durable_bff_sessions.sql',
  'supabase/migrations/20261213080000_sec061_refresh_family.sql',
  'supabase/migrations/20261118140000_release_authority_control_plane.sql',
  'supabase/migrations/20261122190000_release_authority_boot_installations.sql',
  'supabase/migrations/20261122200000_adr007_control_plane_completion.sql',
  'supabase/migrations/20261210123000_release_authority_first_publication_bootstrap.sql',
  'supabase/migrations/20261110124409_42_session_elevations.sql',
  'supabase/migrations/20261120150000_42_session_elevations_platform_scope.sql',
  'supabase/migrations/20261209042939_bff_session_authority_snapshot.sql',
  'supabase/migrations/20261209110000_42_session_elevations_release_control_purpose.sql',
  'supabase/migrations/20261209110200_42_session_elevations_release_control_binding.sql',
  'supabase/migrations/20261209110100_30_access_grants_release_owner_role.sql',
  'supabase/migrations/20261118120000_30_platform_grant_revocations.sql',
  'supabase/migrations/20261110124417_37_tenant_isolation.sql',
  'supabase/migrations/20261223210100_report_projection_assessment_mean_scores_version.sql',
  'supabase/migrations/20261209110300_30_release_owner_grant_revocation.sql',
  'docs/security/inventories/flutter-release-calls.json',
  'docs/security/inventories/production-mode-admission-census.json',
  'docs/security/inventories/production-mode-admission-census.md',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  'docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json',
  'deploy/selfhost/practice/practice-root-core.cjs',
]);

export function vendorInputs(repo = REPO, check = true) {
  for (const input of INPUTS) {
    const source = readFileSync(resolve(repo, input));
    const target = resolve(repo, DESTINATION, input);
    if (check) {
      if (!source.equals(readFileSync(target))) {
        throw new Error(`stale vendored input: ${input}; run node scripts/vendor-backend-jest-inputs.mjs --write`);
      }
    } else {
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, source);
    }
  }
  return `PASS: ${INPUTS.length} backend Jest inputs ${check ? 'match their canonical sources' : 'vendored verbatim'}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3 || !['--check', '--write'].includes(process.argv[2])) {
      throw new Error('usage: node scripts/vendor-backend-jest-inputs.mjs --check|--write');
    }
    console.log(vendorInputs(REPO, process.argv[2] === '--check'));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
