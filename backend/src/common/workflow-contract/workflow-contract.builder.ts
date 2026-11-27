import { workflowContentDigest } from './workflow-contract.digest';
import {
  WORKFLOW_EFFECT_CARDINALITIES,
  WORKFLOW_ENFORCEMENT_MODES,
  type WorkflowContractDefinition,
  type WorkflowTransitionContract,
  type WorkflowTransitionEntry,
} from './workflow-contract.types';

/** Raised at import/boot time: a bad contract fails the build and startup. */
export class WorkflowContractDefinitionError extends Error {
  constructor(public readonly problems: readonly string[]) {
    super(`Invalid workflow transition contract: ${problems.join('; ')}`);
    this.name = 'WorkflowContractDefinitionError';
  }
}

const CAPABILITY_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const nonEmpty = (value: string | undefined): boolean =>
  typeof value === 'string' && value.trim() !== '';

function entryProblems(
  entry: WorkflowTransitionEntry,
  statesByAggregate: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const id = entry.transition_id;
  const problems: string[] = [];
  const states = statesByAggregate.get(entry.aggregate_id);
  if (!states) problems.push(`${id}: aggregate is not declared`);
  else {
    if (!states.has(entry.from_state))
      problems.push(`${id}: from_state is not declared`);
    if (!states.has(entry.to_state))
      problems.push(`${id}: to_state is not declared`);
  }
  if (!CAPABILITY_PATTERN.test(entry.capability))
    problems.push(`${id}: capability is missing`);
  if (!nonEmpty(entry.catalogue_operation_id))
    problems.push(`${id}: catalogue_operation_id is missing`);
  if (!nonEmpty(entry.owning_requirement_id))
    problems.push(`${id}: owning requirement is missing`);
  if (!nonEmpty(entry.scope?.resource) || entry.scope?.tenant !== 'required') {
    problems.push(`${id}: scope predicate is missing`);
  }
  if (entry.version_rule?.base_version !== 'required')
    problems.push(`${id}: base version rule is missing`);
  if (!WORKFLOW_EFFECT_CARDINALITIES.includes(entry.effect_cardinality))
    problems.push(`${id}: effect cardinality is not recognised`);
  if (!WORKFLOW_ENFORCEMENT_MODES.includes(entry.enforcement))
    problems.push(`${id}: enforcement mode is not recognised`);
  if (entry.audit_event === undefined || !nonEmpty(entry.audit_event))
    problems.push(`${id}: audit event is missing`);
  if (!nonEmpty(entry.transaction_boundary))
    problems.push(`${id}: transaction boundary is missing`);
  if (!nonEmpty(entry.recovery) || !nonEmpty(entry.correction))
    problems.push(`${id}: correction/recovery is missing`);
  if (!nonEmpty(entry.retention_class))
    problems.push(`${id}: retention class is missing`);
  if (!nonEmpty(entry.signals?.owner) || !nonEmpty(entry.signals?.runbook)) {
    problems.push(`${id}: production signal owner and runbook are required`);
  }
  return problems;
}

/** Validate a definition and return the frozen, digest-bound contract. */
export function buildWorkflowTransitionContract(
  definition: WorkflowContractDefinition,
): WorkflowTransitionContract {
  const problems: string[] = [];
  if (!nonEmpty(definition.contract_version))
    problems.push('contract_version is missing');

  const statesByAggregate = new Map<string, ReadonlySet<string>>();
  for (const aggregate of definition.aggregates) {
    if (statesByAggregate.has(aggregate.aggregate_id)) {
      problems.push(`${aggregate.aggregate_id}: duplicate aggregate`);
    }
    statesByAggregate.set(aggregate.aggregate_id, new Set(aggregate.states));
    if (aggregate.invariants.length === 0)
      problems.push(`${aggregate.aggregate_id}: invariants are missing`);
    for (const terminal of aggregate.terminal_states) {
      if (!aggregate.states.includes(terminal))
        problems.push(
          `${aggregate.aggregate_id}: terminal state is not declared`,
        );
    }
  }

  const transitionIds = new Set<string>();
  const operationIds = new Set<string>();
  for (const entry of definition.transitions) {
    if (transitionIds.has(entry.transition_id))
      problems.push(`${entry.transition_id}: duplicate transition id`);
    transitionIds.add(entry.transition_id);
    if (operationIds.has(entry.catalogue_operation_id))
      problems.push(`${entry.transition_id}: duplicate catalogue_operation_id`);
    operationIds.add(entry.catalogue_operation_id);
    problems.push(...entryProblems(entry, statesByAggregate));
  }
  if (problems.length > 0) throw new WorkflowContractDefinitionError(problems);

  const body: WorkflowContractDefinition = {
    contract_version: definition.contract_version,
    aggregates: definition.aggregates,
    transitions: definition.transitions,
  };
  return Object.freeze({ ...body, digest: workflowContentDigest(body) });
}
