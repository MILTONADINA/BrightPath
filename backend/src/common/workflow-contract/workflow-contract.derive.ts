import { workflowContentDigest } from './workflow-contract.digest';
import type {
  WorkflowTransitionContract,
  WorkflowTransitionEntry,
} from './workflow-contract.types';

/** FR-008: the client model is a DERIVED artifact; it carries the digest. */
export interface WorkflowClientModel {
  readonly contract_digest: string;
  readonly operations: readonly {
    readonly catalogue_operation_id: string;
    readonly transition_id: string;
    readonly method: string;
    readonly path: string;
  }[];
}

export function projectWorkflowClientModel(
  contract: WorkflowTransitionContract,
): WorkflowClientModel {
  return {
    contract_digest: contract.digest,
    operations: contract.transitions.map((entry) => ({
      catalogue_operation_id: entry.catalogue_operation_id,
      transition_id: entry.transition_id,
      method: entry.handler.method,
      path: entry.handler.path,
    })),
  };
}

/** Every difference between a (possibly hand-edited) model and the contract. */
export function detectWorkflowClientModelDivergence(
  model: WorkflowClientModel,
  contract: WorkflowTransitionContract,
): string[] {
  const problems: string[] = [];
  if (model.contract_digest !== contract.digest)
    problems.push('digest_mismatch');
  const derived = projectWorkflowClientModel(contract);
  if (
    workflowContentDigest(model.operations) !==
    workflowContentDigest(derived.operations)
  ) {
    const known = new Set(derived.operations.map((op) => op.transition_id));
    for (const op of model.operations) {
      if (!known.has(op.transition_id))
        problems.push(`extra_operation:${op.transition_id}`);
    }
    const present = new Set(model.operations.map((op) => op.transition_id));
    for (const op of derived.operations) {
      if (!present.has(op.transition_id))
        problems.push(`missing_operation:${op.transition_id}`);
    }
    if (!problems.some((p) => p.includes('_operation:')))
      problems.push('operation_edited');
  }
  return problems;
}

/** Mermaid diagram generated from the contract; the header carries the digest. */
export function renderWorkflowDiagram(
  contract: WorkflowTransitionContract,
): string {
  const lines = [
    `%% contract_version=${contract.contract_version} digest=${contract.digest}`,
    '%% generated: never hand-edit',
  ];
  for (const aggregate of contract.aggregates) {
    lines.push(`%% aggregate ${aggregate.aggregate_id}`, 'stateDiagram-v2');
    for (const entry of contract.transitions.filter(
      (t) => t.aggregate_id === aggregate.aggregate_id,
    )) {
      lines.push(
        `  ${entry.from_state} --> ${entry.to_state}: ${entry.transition_id}`,
      );
    }
  }
  return `${lines.join('\n')}\n`;
}

export function detectWorkflowDiagramDivergence(
  diagram: string,
  contract: WorkflowTransitionContract,
): boolean {
  return diagram !== renderWorkflowDiagram(contract);
}

export interface WorkflowAcceptanceCase {
  readonly case_id: string;
  readonly transition_id: string;
  readonly expect: string;
}

/** FR-006(c): one acceptance case per contract entry, derived not written. */
export function deriveWorkflowAcceptanceCases(
  contract: WorkflowTransitionContract,
): WorkflowAcceptanceCase[] {
  return contract.transitions.map((entry: WorkflowTransitionEntry) => ({
    case_id: `ACCEPT.${entry.transition_id}`,
    transition_id: entry.transition_id,
    expect: `${entry.from_state}->${entry.to_state}`,
  }));
}

/**
 * Acceptance anchors are the committed cases (one per shipped transition,
 * SC-001). An anchor whose entry was removed, or an entry with no anchor, fails.
 */
export function checkWorkflowAcceptanceCoverage(
  anchoredTransitionIds: readonly string[],
  contract: WorkflowTransitionContract,
): string[] {
  const derived = new Set(
    deriveWorkflowAcceptanceCases(contract).map((c) => c.transition_id),
  );
  const anchored = new Set(anchoredTransitionIds);
  return [
    ...anchoredTransitionIds
      .filter((id) => !derived.has(id))
      .map((id) => `anchor_without_entry:${id}`),
    ...[...derived]
      .filter((id) => !anchored.has(id))
      .map((id) => `entry_without_anchor:${id}`),
  ];
}

/** Contract with one entry removed (the mutation drill input). */
export function workflowContractWithout(
  contract: WorkflowTransitionContract,
  transitionId: string,
  build: (definition: {
    contract_version: string;
    aggregates: WorkflowTransitionContract['aggregates'];
    transitions: WorkflowTransitionContract['transitions'];
  }) => WorkflowTransitionContract,
): WorkflowTransitionContract {
  return build({
    contract_version: contract.contract_version,
    aggregates: contract.aggregates,
    transitions: contract.transitions.filter(
      (t) => t.transition_id !== transitionId,
    ),
  });
}

export interface WorkflowHandlerBinding {
  readonly transition_id: string;
  readonly method: string;
  readonly path: string;
}

/**
 * SC-001: every entry has exactly one handler binding and every bound handler
 * has an entry. A binding whose route differs from the entry is also an orphan.
 */
export function findWorkflowBindingOrphans(
  contract: WorkflowTransitionContract,
  bindings: readonly WorkflowHandlerBinding[],
): string[] {
  const problems: string[] = [];
  for (const binding of bindings) {
    const entry = contract.transitions.find(
      (t) => t.transition_id === binding.transition_id,
    );
    if (!entry) {
      problems.push(`handler_without_entry:${binding.method} ${binding.path}`);
    } else if (
      entry.handler.method !== binding.method ||
      entry.handler.path !== binding.path
    ) {
      problems.push(`binding_route_mismatch:${binding.transition_id}`);
    }
  }
  for (const entry of contract.transitions) {
    const count = bindings.filter(
      (b) => b.transition_id === entry.transition_id,
    ).length;
    if (count === 0)
      problems.push(`entry_without_handler:${entry.transition_id}`);
    if (count > 1)
      problems.push(`entry_with_duplicate_handlers:${entry.transition_id}`);
  }
  return problems;
}
