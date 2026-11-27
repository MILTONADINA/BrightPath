/**
 * FR-001 persistence-contract comparison for the feature 14 gate (US-14.1,
 * BP-BLUEPRINT-0029-AC-001).
 *
 * An intended entity (a feature spec's Data Model row) is compared with the
 * exact Prisma model, the ordered migration replay and the DTO/OpenAPI
 * classes that expose it. A field is IMPLEMENTED only when all three carry it;
 * every other field stays a PROPOSAL and is reported with the source(s) that
 * lack it, so an illustrative field can never count as implemented behaviour.
 * Pure: callers pass parsed facts.
 */

import {
  comparePersistenceContract,
  type AppliedEntityContract,
  type IntendedEntity,
  type PersistenceContractVerdict,
} from '../graph-domain-persistence-policy-helper';
import type { ContractFinding } from './contract-findings.helper';
import type { PrismaModelFacts } from './prisma-schema-parser.helper';

export interface IntendedEntitySource extends IntendedEntity {
  /** Spec the row comes from. */
  spec: string;
  /** DTO / view classes that expose the entity (request and response). */
  dtoClasses: readonly string[];
}

/**
 * Feature 14 Data Model Requirements, field names exactly as the spec writes
 * them (features/feature-14-domain-persistence.md). Where the spec's wording is
 * illustrative ("actor", "closed_membership_ids[]", "required receipt ids"),
 * the snake_case form is kept verbatim so the comparison reports it as a
 * PROPOSAL rather than silently renaming it to whatever the schema chose.
 * `release_labels` is build metadata with no API row in the spec, so it names
 * no DTO class and its fields stay proposals (open question in notes.md).
 */
export const FEATURE_14_INTENDED_ENTITIES: readonly IntendedEntitySource[] = [
  {
    spec: 'feature-14',
    entity: 'tenant_provisioning_intents',
    fields: [
      'intent_id',
      'provider_subject_hash',
      'state',
      'tenant_id',
      'expires_at',
      'recovery_owner',
    ],
    dtoClasses: [
      'DomainPersistenceProvisionTenantDto',
      'DomainPersistenceProvisionResultView',
    ],
  },
  {
    spec: 'feature-14',
    entity: 'tenant_lifecycle_transitions',
    fields: [
      'tenant_id',
      'from_state',
      'to_state',
      'actor',
      'reason',
      'effective_at',
      'intent_id',
    ],
    dtoClasses: [
      'DomainPersistenceArchiveTenantDto',
      'DomainPersistenceRestoreTenantDto',
      'DomainPersistenceTenantLifecycleView',
    ],
  },
  {
    spec: 'feature-14',
    entity: 'tenant_config_versions',
    fields: [
      'tenant_id',
      'organization_id',
      'key',
      'value',
      'version',
      'effective_from',
    ],
    dtoClasses: [
      'DomainPersistencePutTenantConfigDto',
      'DomainPersistenceTenantConfigVersionView',
    ],
  },
  {
    spec: 'feature-14',
    entity: 'enrolment_exits',
    fields: [
      'enrolment_id',
      'tenant_id',
      'organization_id',
      'effective_at',
      'reason_code',
      'reason_text',
      'closed_membership_ids',
      'intent_id',
    ],
    dtoClasses: ['WithdrawEnrollmentDto', 'EnrolmentExitView'],
  },
  {
    spec: 'feature-14',
    entity: 'membership_end_events',
    fields: [
      'tenant_id',
      'organization_id',
      'exit_id',
      'membership_kind',
      'membership_id',
      'ended_at',
      'reason_code',
    ],
    dtoClasses: ['EnrolmentExitClosedMembershipView', 'EnrolmentExitView'],
  },
  {
    spec: 'feature-14',
    entity: 'release_labels',
    fields: ['claim', 'required_receipt_ids', 'present_receipt_ids'],
    dtoClasses: [],
  },
];

// ------------------------------------------------------------- DTO reading

function classBody(source: string, openBrace: number): string {
  let depth = 0;
  for (let i = openBrace; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(openBrace + 1, i);
    }
  }
  return source.slice(openBrace + 1);
}

/** Top-level property names of every exported class in a TS source. */
export function parseDtoClassFields(source: string): Map<string, string[]> {
  const classes = new Map<string, string[]>();
  const pattern = /export\s+(?:abstract\s+)?class\s+(\w+)[^{]*\{/g;
  for (const match of source.matchAll(pattern)) {
    const body = classBody(source, (match.index ?? 0) + match[0].length - 1);
    const fields: string[] = [];
    let depth = 0;
    for (const line of body.split('\n')) {
      if (depth === 0) {
        const property = /^\s*(?:readonly\s+)?([A-Za-z_]\w*)[!?]?\s*:/.exec(
          line,
        );
        if (property && !line.trim().startsWith('@')) fields.push(property[1]);
      }
      for (const ch of line) {
        if (ch === '{' || ch === '(' || ch === '[') depth += 1;
        if (ch === '}' || ch === ')' || ch === ']') depth -= 1;
      }
    }
    classes.set(match[1], [
      ...new Set([...(classes.get(match[1]) ?? []), ...fields]),
    ]);
  }
  return classes;
}

/** OpenAPI component schema property names (backend/openapi.json). */
export function openApiSchemaFields(
  openapi: unknown,
  schemaName: string,
): string[] {
  const schemas = (
    openapi as { components?: { schemas?: Record<string, unknown> } } | null
  )?.components?.schemas;
  const schema = schemas?.[schemaName] as
    { properties?: Record<string, unknown> } | undefined;
  return schema?.properties ? Object.keys(schema.properties) : [];
}

// --------------------------------------------------------------- comparison

export interface SchemaContractInputs {
  models: readonly PrismaModelFacts[];
  migrationColumns: ReadonlyMap<string, readonly string[]>;
  dtoClasses: ReadonlyMap<string, readonly string[]>;
  openapi?: unknown;
}

export function appliedContractFor(
  intended: IntendedEntitySource,
  inputs: SchemaContractInputs,
): AppliedEntityContract | null {
  const model = inputs.models.find(
    (candidate) =>
      candidate.table === intended.entity &&
      (candidate.schema ?? 'public') === 'public',
  );
  const migrationFields = inputs.migrationColumns.get(intended.entity);
  if (!model || !migrationFields) return null;
  const dtoFields = new Set<string>();
  for (const name of intended.dtoClasses) {
    for (const field of inputs.dtoClasses.get(name) ?? []) dtoFields.add(field);
    for (const field of openApiSchemaFields(inputs.openapi, name))
      dtoFields.add(field);
  }
  return {
    prismaFields: model.columns.map((column) => column.column),
    migrationFields: [...migrationFields],
    dtoFields: [...dtoFields],
  };
}

export type SchemaContractReason =
  | 'ENTITY_NOT_APPLIED'
  | 'NOT_IN_PRISMA_MODEL'
  | 'NOT_IN_ORDERED_MIGRATION'
  | 'NOT_IN_DTO_OPENAPI';

export function verdictsFor(
  entities: readonly IntendedEntitySource[],
  inputs: SchemaContractInputs,
): PersistenceContractVerdict[] {
  return entities.map((entity) =>
    comparePersistenceContract(entity, appliedContractFor(entity, inputs)),
  );
}

export function reviewSchemaContract(
  entities: readonly IntendedEntitySource[],
  inputs: SchemaContractInputs,
): ContractFinding[] {
  const findings: ContractFinding[] = [];
  for (const entity of entities) {
    const applied = appliedContractFor(entity, inputs);
    const verdict = comparePersistenceContract(entity, applied);
    if (applied === null) {
      findings.push({
        rule: 'FR-001',
        subject: entity.entity,
        reason: 'ENTITY_NOT_APPLIED',
        detail:
          'no matching Prisma model and ordered migration table; every field is a PROPOSAL',
      });
      continue;
    }
    for (const field of verdict.proposalFields) {
      const subject = `${entity.entity}.${field}`;
      const missing: [SchemaContractReason, readonly string[]][] = [
        ['NOT_IN_PRISMA_MODEL', applied.prismaFields],
        ['NOT_IN_ORDERED_MIGRATION', applied.migrationFields],
        ['NOT_IN_DTO_OPENAPI', applied.dtoFields],
      ];
      for (const [reason, present] of missing) {
        if (!present.includes(field)) {
          findings.push({
            rule: 'FR-001',
            subject,
            reason,
            detail: `${entity.spec} field stays a PROPOSAL and cannot count as implemented behaviour`,
          });
        }
      }
    }
  }
  return findings;
}
