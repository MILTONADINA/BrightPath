/**
 * Feature 14 persistence-contract gate (US-14.1): runs FR-001, FR-006, FR-008
 * and FR-014 over one set of repository texts and returns sorted findings.
 *
 * Pure: scripts/check-domain-persistence-contract.mjs reads the real
 * schema.prisma, supabase/migrations, DTO sources and openapi.json and passes
 * their text here; the specs pass fixtures. The checks are verification
 * functions and a CI gate, never an HTTP route (feature 14 API Requirements).
 */

import { sortFindings, type ContractFinding } from './contract-findings.helper';
import {
  reviewJsonColumns,
  type JsonBoundaryEvidence,
  type JsonExtensionRegistration,
  JSON_EXTENSION_REGISTRY,
} from './json-boundary.helper';
import {
  parseScopeClassDeclarations,
  replayMigrationColumns,
  type MigrationFile,
} from './migration-replay.helper';
import { reviewNamespaceUniques } from './namespace.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';
import {
  FEATURE_14_INTENDED_ENTITIES,
  parseDtoClassFields,
  reviewSchemaContract,
  type IntendedEntitySource,
} from './schema-contract.helper';
import {
  REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
  reviewSchemaScopes,
  type ReviewedClosedCatalogueContract,
} from './scope-class.helper';

export interface ContractGateInputs {
  schemaPrisma: string;
  migrations: readonly MigrationFile[];
  /** DTO / view TypeScript sources. */
  dtoSources: readonly string[];
  openapi?: unknown;
  evidence: JsonBoundaryEvidence;
  intendedEntities?: readonly IntendedEntitySource[];
  jsonRegistry?: readonly JsonExtensionRegistration[];
  reviewedContracts?: readonly ReviewedClosedCatalogueContract[];
}

export function runDomainPersistenceContract(
  inputs: ContractGateInputs,
): ContractFinding[] {
  const models = parsePrismaModels(inputs.schemaPrisma);
  const migrationColumns = replayMigrationColumns(inputs.migrations);
  const declarations = parseScopeClassDeclarations(inputs.migrations);
  const dtoClasses = new Map<string, string[]>();
  for (const source of inputs.dtoSources) {
    for (const [name, fields] of parseDtoClassFields(source)) {
      dtoClasses.set(name, [
        ...new Set([...(dtoClasses.get(name) ?? []), ...fields]),
      ]);
    }
  }
  return sortFindings([
    ...reviewSchemaContract(
      inputs.intendedEntities ?? FEATURE_14_INTENDED_ENTITIES,
      {
        models,
        migrationColumns,
        dtoClasses,
        openapi: inputs.openapi,
      },
    ),
    ...reviewNamespaceUniques(models),
    ...reviewJsonColumns(
      models,
      inputs.evidence,
      inputs.jsonRegistry ?? JSON_EXTENSION_REGISTRY,
    ),
    ...reviewSchemaScopes(
      models,
      declarations,
      inputs.reviewedContracts ?? REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
    ),
  ]);
}

/** Named-reason summary line per finding, as the CLI prints it. */
export function formatFinding(finding: ContractFinding): string {
  return `${finding.rule} ${finding.reason} ${finding.subject}${
    finding.detail ? ` - ${finding.detail}` : ''
  }`;
}
