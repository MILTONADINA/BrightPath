import type { OperationCatalogue } from '../operation-catalogue';
import {
  ERROR_REGISTRY,
  type RegisteredErrorCode,
  isRegisteredErrorCode,
} from './error-registry';

/**
 * INV-CONTRACT-030 — per-operation identifier, effect and error declarations
 * keyed by `catalogue_operation_id` (BP-IDENTIFIER-CONTRACT-001, ADR-007 §1).
 *
 * The registry is deliberately empty: a declaration is product semantics that
 * needs LB-06 review and the OWNER-API-001 decision before it can carry a
 * `reviewReceipt`. Profile admission refuses an enabled operation without a
 * reviewed declaration, so an empty registry admits nothing.
 */
export type EffectCardinality =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'ZERO_OR_ONE' }
  | {
      readonly kind: 'BOUNDED_GRAPH';
      readonly nodes: readonly string[];
      readonly maxEffects: number;
    };

export interface OperationContract {
  readonly effect: EffectCardinality;
  readonly intentId: 'REQUIRED' | 'NOT_APPLICABLE';
  readonly idempotencyKey: 'REQUIRED' | 'NOT_APPLICABLE';
  readonly effectId: 'SERVER_ISSUED' | 'NOT_APPLICABLE';
  readonly errorCodes: readonly RegisteredErrorCode[];
  /** Immutable review/approval receipt reference; null means unreviewed. */
  readonly reviewReceipt: string | null;
}

export const OPERATION_CONTRACTS: Readonly<Record<string, OperationContract>> =
  {};

export function operationContractFor(
  contracts: Readonly<Record<string, OperationContract>>,
  catalogueOperationId: string,
): OperationContract | undefined {
  return Object.hasOwn(contracts, catalogueOperationId)
    ? contracts[catalogueOperationId]
    : undefined;
}

const NODE = /^[a-z][a-z0-9_]*$/;

function effectProblems(where: string, effect: EffectCardinality): string[] {
  if (effect.kind === 'NONE' || effect.kind === 'ZERO_OR_ONE') return [];
  if (effect.kind !== 'BOUNDED_GRAPH') {
    return [`${where} has an unknown effect cardinality`];
  }
  const problems: string[] = [];
  const nodes = effect.nodes;
  if (
    nodes.length === 0 ||
    new Set(nodes).size !== nodes.length ||
    nodes.some((node) => !NODE.test(node))
  ) {
    problems.push(`${where} needs unique, well-formed graph node identities`);
  }
  if (
    !Number.isSafeInteger(effect.maxEffects) ||
    effect.maxEffects < Math.max(1, nodes.length)
  ) {
    problems.push(`${where} needs a finite maximum no smaller than its nodes`);
  }
  return problems;
}

export function operationContractProblems(
  contracts: Readonly<Record<string, OperationContract>>,
  catalogue: OperationCatalogue,
): string[] {
  const problems: string[] = [];
  for (const [id, contract] of Object.entries(contracts)) {
    const where = `operation contract ${id}`;
    if (!catalogue.entries.has(id)) {
      problems.push(`${where} names an uncatalogued operation`);
    }
    problems.push(...effectProblems(where, contract.effect));
    const effectful = contract.effect.kind !== 'NONE';
    const identities = [
      contract.intentId === 'REQUIRED',
      contract.idempotencyKey === 'REQUIRED',
      contract.effectId === 'SERVER_ISSUED',
    ];
    if (identities.some((applies) => applies !== effectful)) {
      problems.push(
        `${where} must require intent, idempotency key and server effect identity exactly when it has an effect`,
      );
    }
    const codes = contract.errorCodes;
    if (
      new Set(codes).size !== codes.length ||
      codes.some((code) => !isRegisteredErrorCode(code))
    ) {
      problems.push(`${where} lists a repeated or unregistered error code`);
    }
    const indeterminate = codes.some(
      (code) =>
        isRegisteredErrorCode(code) &&
        ERROR_REGISTRY[code].outcome === 'INDETERMINATE',
    );
    if (effectful && !indeterminate) {
      problems.push(`${where} has an effect but no indeterminate outcome code`);
    }
    if (contract.reviewReceipt !== null && contract.reviewReceipt.length < 8) {
      problems.push(`${where} has an empty or malformed review receipt`);
    }
  }
  return problems;
}
