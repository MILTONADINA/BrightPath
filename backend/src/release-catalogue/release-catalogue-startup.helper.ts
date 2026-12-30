/**
 * Feature 39 FR-008 / FR-012: one pure totality verdict shared by the startup
 * check (compiled Nest bindings) and its tests. The build check
 * (scripts/check-release-catalogue.mjs) applies the same rules to the
 * generated route inventory.
 */
import {
  missingBootRouteKinds,
  validateCatalogue,
  type BootRouteKind,
  type CatalogueDefect,
  type CatalogueEntry,
  type CatalogueFinding,
  type CompiledBinding,
} from '../common/release-operation-catalogue.helper';
import { authenticationClassFindings } from '../common/release-operation-authentication-class.helper';

export interface CatalogueTotalityReport {
  ok: boolean;
  findings: CatalogueFinding[];
  missing_boot_route_kinds: BootRouteKind[];
  /** Compiled bindings with no catalogue entry (denied at request time). */
  unmapped_count: number;
  compiled_count: number;
  entry_count: number;
  /** Bounded, payload-free summary for logs and the thrown error. */
  summary: string;
}

const SUMMARY_SUBJECTS = 20;

export function evaluateCatalogueTotality(
  entries: readonly CatalogueEntry[],
  compiled: readonly CompiledBinding[],
  artifactMembers: readonly string[],
  completeEntries: readonly CatalogueEntry[] = entries,
): CatalogueTotalityReport {
  const verdict = validateCatalogue(entries, compiled, artifactMembers);
  // Boot-kind coverage describes the complete catalogue, not the build subset.
  const missingKinds = missingBootRouteKinds(completeEntries);
  const findings = [
    ...verdict.findings,
    // ADR-007 §3: the authentication class is required metadata.
    ...authenticationClassFindings(completeEntries),
    ...missingKinds.map((k): CatalogueFinding => ({
      defect: 'BOOT_ROUTE_UNCLASSED',
      subject: `boot-kind:${k}`,
    })),
  ];
  const unmapped = findings.filter(
    (f) => f.defect === 'MISSING_MAPPING',
  ).length;
  return {
    ok: findings.length === 0,
    findings,
    missing_boot_route_kinds: missingKinds,
    unmapped_count: unmapped,
    compiled_count: compiled.length,
    entry_count: entries.length,
    summary: summarize(findings),
  };
}

function summarize(findings: readonly CatalogueFinding[]): string {
  if (findings.length === 0) return 'no findings';
  const counts = new Map<CatalogueDefect, number>();
  for (const f of findings)
    counts.set(f.defect, (counts.get(f.defect) ?? 0) + 1);
  const byDefect = [...counts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([d, n]) => `${d}=${n}`)
    .join(',');
  const nonMissing = findings.filter((f) => f.defect !== 'MISSING_MAPPING');
  const shown = (nonMissing.length > 0 ? nonMissing : findings)
    .slice(0, SUMMARY_SUBJECTS)
    .map((f) => `${f.defect}:${f.subject}`)
    .join('; ');
  return `${byDefect} | ${shown}`;
}
