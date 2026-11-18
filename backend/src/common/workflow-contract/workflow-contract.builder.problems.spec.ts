import {
  buildWorkflowTransitionContract,
  WorkflowContractDefinitionError,
} from './workflow-contract.builder';
import { WORKFLOW_CONTRACT_DEFINITION } from './workflow-contract.registry';
import type {
  WorkflowContractDefinition,
  WorkflowTransitionEntry,
} from './workflow-contract.types';

const def = WORKFLOW_CONTRACT_DEFINITION;
const base = def.transitions[0];
const aggregate = def.aggregates[0];
const id = base.transition_id;

const withEntry = (
  patch: Record<string, unknown>,
): WorkflowContractDefinition => ({
  ...def,
  transitions: [{ ...base, ...patch } as WorkflowTransitionEntry],
});
const problemsOf = (d: WorkflowContractDefinition): readonly string[] => {
  try {
    buildWorkflowTransitionContract(d);
  } catch (e) {
    expect(e).toBeInstanceOf(WorkflowContractDefinitionError);
    return (e as WorkflowContractDefinitionError).problems;
  }
  throw new Error('expected the definition to be rejected');
};

describe('buildWorkflowTransitionContract problems', () => {
  it('accepts the published definition and freezes a digest-bound contract', () => {
    const contract = buildWorkflowTransitionContract(def);
    expect(Object.isFrozen(contract)).toBe(true);
    expect(contract.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(buildWorkflowTransitionContract(def).digest).toBe(contract.digest);
  });

  it('the error names every problem and carries the list', () => {
    const e = new WorkflowContractDefinitionError(['a', 'b']);
    expect(e.name).toBe('WorkflowContractDefinitionError');
    expect(e.message).toBe('Invalid workflow transition contract: a; b');
    expect(e.problems).toEqual(['a', 'b']);
  });

  it('rejects a blank contract version', () => {
    expect(problemsOf({ ...def, contract_version: '  ' })).toContain(
      'contract_version is missing',
    );
  });

  it('rejects aggregate defects: duplicate, no invariants, undeclared terminal state', () => {
    expect(
      problemsOf({ ...def, aggregates: [aggregate, aggregate] }),
    ).toContain(`${aggregate.aggregate_id}: duplicate aggregate`);
    expect(
      problemsOf({ ...def, aggregates: [{ ...aggregate, invariants: [] }] }),
    ).toContain(`${aggregate.aggregate_id}: invariants are missing`);
    expect(
      problemsOf({
        ...def,
        aggregates: [{ ...aggregate, terminal_states: ['ghost'] }],
      }),
    ).toContain(`${aggregate.aggregate_id}: terminal state is not declared`);
  });

  it('rejects two transitions sharing a catalogue operation', () => {
    const second = { ...base, transition_id: 'other.transition' };
    expect(problemsOf({ ...def, transitions: [base, second] })).toContain(
      'other.transition: duplicate catalogue_operation_id',
    );
  });

  it.each<[string, Record<string, unknown>, string]>([
    [
      'malformed capability',
      { capability: 'Attendance' },
      'capability is missing',
    ],
    [
      'single-segment capability',
      { capability: 'attendance' },
      'capability is missing',
    ],
    [
      'blank catalogue operation',
      { catalogue_operation_id: ' ' },
      'catalogue_operation_id is missing',
    ],
    [
      'blank owning requirement',
      { owning_requirement_id: '' },
      'owning requirement is missing',
    ],
    [
      'tenant predicate not required',
      {
        scope: {
          tenant: 'optional',
          leaf_school: 'required',
          resource: 'policy',
        },
      },
      'scope predicate is missing',
    ],
    ['no scope', { scope: undefined }, 'scope predicate is missing'],
    [
      'no base version rule',
      { version_rule: { base_version: 'optional' } },
      'base version rule is missing',
    ],
    [
      'no version rule',
      { version_rule: undefined },
      'base version rule is missing',
    ],
    [
      'unknown effect cardinality',
      { effect_cardinality: 'MANY' },
      'effect cardinality is not recognised',
    ],
    [
      'unknown enforcement mode',
      { enforcement: 'maybe' },
      'enforcement mode is not recognised',
    ],
    [
      'undefined audit event',
      { audit_event: undefined },
      'audit event is missing',
    ],
    ['blank audit event', { audit_event: ' ' }, 'audit event is missing'],
    [
      'blank transaction boundary',
      { transaction_boundary: '' },
      'transaction boundary is missing',
    ],
    ['blank recovery', { recovery: '' }, 'correction/recovery is missing'],
    ['blank correction', { correction: '' }, 'correction/recovery is missing'],
    [
      'blank retention class',
      { retention_class: '' },
      'retention class is missing',
    ],
    [
      'no signal owner',
      {
        signals: { owner: '', runbook: 'rb', threshold: 'PENDING_MEASUREMENT' },
      },
      'production signal owner and runbook are required',
    ],
    [
      'no signal runbook',
      {
        signals: { owner: 'o', runbook: ' ', threshold: 'PENDING_MEASUREMENT' },
      },
      'production signal owner and runbook are required',
    ],
    [
      'no signals',
      { signals: undefined },
      'production signal owner and runbook are required',
    ],
  ])('rejects %s', (_n, patch, text) => {
    expect(problemsOf(withEntry(patch))).toContain(`${id}: ${text}`);
  });

  it('reports every defect at once rather than stopping at the first', () => {
    const problems = problemsOf(
      withEntry({ capability: 'x', recovery: '', retention_class: '' }),
    );
    expect(problems.length).toBeGreaterThanOrEqual(3);
  });
});
