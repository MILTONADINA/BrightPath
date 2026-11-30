import {
  OPERATION_CLASSES,
  validateCatalogue,
  type CatalogueEntry,
  type CompiledBinding,
} from '../common/release-operation-catalogue.helper';
import { authenticationClassFindings } from '../common/release-operation-authentication-class.helper';
import { admittedReleaseEntries } from './adr007-release-exclusion.helper';
import { isReadonlyArray } from '../common/readonly-array.helper';

/** Observations must come from the built artifact, not the development inventory. */
export interface ReleaseBuildObservation {
  compiled: readonly CompiledBinding[];
  router: readonly string[];
  discovery: readonly string[];
  published: readonly string[];
}

export interface ReleaseBuildContract {
  entries: readonly CatalogueEntry[];
  allowlist: readonly string[];
  artifactMembers: readonly string[];
}

function exactSet(
  label: string,
  actual: readonly string[],
  expected: readonly string[],
): string[] {
  const findings: string[] = [];
  const seen = new Set<string>();
  for (const value of actual) {
    if (seen.has(value)) findings.push(`${label}:DUPLICATE:${value}`);
    seen.add(value);
    if (!expected.includes(value)) findings.push(`${label}:EXTRA:${value}`);
  }
  for (const value of expected) {
    if (!seen.has(value)) findings.push(`${label}:MISSING:${value}`);
  }
  return findings;
}

/** Strict release-only gate; deliberately does not change report-only development. */
export function verifyReleaseBuild(
  contract: ReleaseBuildContract,
  observed: ReleaseBuildObservation,
): string[] {
  const { entries, allowlist, artifactMembers } = contract;
  const membershipFindings: string[] = [];
  let admitted: readonly CatalogueEntry[];
  try {
    admitted = admittedReleaseEntries(entries, allowlist);
  } catch (error) {
    membershipFindings.push(
      `ALLOWLIST:${error instanceof Error ? error.message : String(error)}`,
    );
    admitted = entries.filter((entry) =>
      allowlist.includes(entry.catalogue_operation_id),
    );
  }
  // Validate the complete contract independently of which handlers are mounted.
  // Then prove executable totality against only the admitted build projection.
  const findings = validateCatalogue(
    entries,
    entries.map(({ binding, artifact_member }) => ({
      binding,
      artifact_member,
    })),
    artifactMembers,
  ).findings.map((f) => `${f.defect}:${f.subject}:${f.detail ?? ''}`);
  findings.push(
    ...authenticationClassFindings(entries).map(
      (f) => `${f.defect}:${f.subject}:`,
    ),
  );
  findings.push(...membershipFindings);
  findings.push(
    ...validateCatalogue(
      admitted,
      observed.compiled,
      artifactMembers,
    ).findings.map((f) => `${f.defect}:${f.subject}:${f.detail ?? ''}`),
  );
  const ids = [
    ...new Set(admitted.map((e) => e.catalogue_operation_id)),
  ].sort();
  const byId = new Map<string, CatalogueEntry>();
  const allowedScopes = [
    'CONTROL_PLANE',
    'PUBLICATION',
    'PRE_PRINCIPAL',
    'TENANT',
    'TENANT_SCHOOL',
    'TENANT_SCHOOL_RESOURCE',
  ];
  for (const entry of entries) {
    const id = entry.catalogue_operation_id;
    if (!OPERATION_CLASSES.includes(entry.operation_class))
      findings.push(`INVALID_OPERATION_CLASS:${id}`);
    for (const field of [
      'acceptance_ids',
      'signals',
      'gates',
      'client_versions',
      'dependencies',
    ] as const) {
      const values = entry[field];
      if (
        !Array.isArray(values) ||
        values.some(
          (value) => typeof value !== 'string' || value.trim().length === 0,
        )
      )
        findings.push(`INVALID_STRING_LIST:${id}:${field}`);
    }
    if (!['NONE', 'INTENT_ID'].includes(entry.idempotency))
      findings.push(`INVALID_IDEMPOTENCY:${id}`);
    if (
      !isReadonlyArray(entry.effect_time_revalidation) ||
      entry.effect_time_revalidation.some(
        (value) =>
          !['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE', 'PROVIDER_GATE'].includes(
            value,
          ),
      )
    )
      findings.push(`INVALID_REVALIDATION:${id}`);
    if (!allowedScopes.includes(entry.scope_kind))
      findings.push(`INVALID_SCOPE:${id}`);
    if (
      !Array.isArray(entry.dependencies) ||
      new Set(entry.dependencies).size !== entry.dependencies.length
    ) {
      findings.push(`INVALID_DEPENDENCIES:${id}`);
    }
    if (!Array.isArray(entry.gates) || entry.gates.length === 0)
      findings.push(`MISSING_GATES:${id}`);
    if (!Array.isArray(entry.client_versions))
      findings.push(`MISSING_CLIENT_CONTRACT:${id}`);
    if (!['NONE', 'ZERO_OR_ONE', 'BOUNDED_GRAPH'].includes(entry.effect_class))
      findings.push(`INVALID_EFFECT:${id}`);
    const prior = byId.get(id);
    // Every declared field except the transport binding belongs to alias semantics.
    if (prior) {
      const semantic = (value: CatalogueEntry): string =>
        JSON.stringify(
          Object.keys(value)
            .filter((key) => key !== 'binding')
            .sort()
            .map((key) => {
              const field: unknown = Reflect.get(value, key);
              return [key, field];
            }),
        );
      if (semantic(prior) !== semantic(entry))
        findings.push(`ALIAS_CONTRACT_DIFFER:${id}`);
    } else byId.set(id, entry);
    for (const dependency of entry.dependencies ?? []) {
      if (allowlist.includes(id) && !allowlist.includes(dependency))
        findings.push(`UNRELEASED_CHILD:${id}:${dependency}`);
    }
  }
  const http = admitted
    .filter((e) => /^[A-Z]+ \//.test(e.binding))
    .map((e) => e.binding);
  findings.push(...exactSet('ROUTER', observed.router, http));
  findings.push(...exactSet('DISCOVERY', observed.discovery, ids));
  findings.push(...exactSet('PUBLISHED', observed.published, ids));
  findings.push(
    ...exactSet(
      'COMPILED',
      observed.compiled.map((b) => b.binding),
      admitted.map((e) => e.binding),
    ),
  );
  return findings.sort();
}
