/**
 * Feature 51 FR-002/FR-003 inventory report (tool output, O-51-3): a release
 * artifact with a digest, not a route.
 *
 *   npx ts-node --transpile-only scripts/api-authority-inventory-report.ts \
 *     [--openapi openapi.json] [--evidence evidence.json] [--decision decision.json] \
 *     [--out report.json] [--page 1]
 *
 * Without evidence every route reports behavior and release evidence as not
 * current; without a signed decision every route is denied (ADR-007 Proposed).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scanApiAuthorityControllerRoutes } from '../src/common/api-inventory/api-authority-controller-routes.helper';
import {
  apiAuthoritySha256,
  buildApiAuthorityInventoryReport,
  pageApiAuthorityInventoryReport,
} from '../src/common/api-inventory/api-authority-inventory.report';
import type { ApiAuthorityInventoryEvidence } from '../src/common/api-inventory/api-authority-inventory.types';

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const openapiPath = resolve(option('openapi') ?? 'openapi.json');
const openapiText = readFileSync(openapiPath, 'utf8');
const evidenceFile = option('evidence');
const decisionFile = option('decision');
const evidence: ApiAuthorityInventoryEvidence = evidenceFile
  ? JSON.parse(readFileSync(resolve(evidenceFile), 'utf8'))
  : {
      artifact_digest: apiAuthoritySha256(openapiText),
      behavior: [],
      release: [],
      handler_contract_violations: [],
    };
const scan = scanApiAuthorityControllerRoutes(resolve('src'));
const report = buildApiAuthorityInventoryReport({
  document: JSON.parse(openapiText),
  evidence,
  controllerRouteKeys: scan.routeKeys,
  decision: decisionFile
    ? JSON.parse(readFileSync(resolve(decisionFile), 'utf8'))
    : null,
});
const out = option('out');
if (out) writeFileSync(resolve(out), JSON.stringify(report, null, 2));
const count = (pick: (e: (typeof report.entries)[number]) => boolean) =>
  report.entries.filter(pick).length;
console.log(
  JSON.stringify(
    {
      report_digest: report.report_digest,
      entry_count: report.entry_count,
      behavior_current: count((e) => e.behavior_evidence_current.current),
      release_current: count((e) => e.release_evidence_current.current),
      admitted: count(
        (e) => e.admission === 'ADMITTED_BY_SIGNED_RELEASE_DECISION',
      ),
      mismatches: report.mismatches.length,
      unsupported_controller_shapes: scan.unsupported.length,
      page: pageApiAuthorityInventoryReport(
        report,
        Number(option('page') ?? 1),
      ),
    },
    null,
    2,
  ),
);
