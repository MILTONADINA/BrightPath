import {
  buildWorkflowTransitionContract,
  WorkflowContractDefinitionError,
} from './workflow-contract.builder';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_CONTRACT_DEFINITION,
} from './workflow-contract.registry';
import type { WorkflowContractDefinition } from './workflow-contract.types';

const base = WORKFLOW_CONTRACT_DEFINITION.transitions[0];

const withEntry = (
  patch: Record<string, unknown>,
): WorkflowContractDefinition => ({
  ...WORKFLOW_CONTRACT_DEFINITION,
  transitions: [{ ...base, ...patch } as typeof base],
});

describe('workflow contract builder', () => {
  it('FR-004 publishes one frozen, digest-bound contract with states and per-transition authority', () => {
    expect(Object.isFrozen(PUBLISHED_WORKFLOW_CONTRACT)).toBe(true);
    expect(PUBLISHED_WORKFLOW_CONTRACT.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    const entry = PUBLISHED_WORKFLOW_CONTRACT.transitions[0];
    expect(entry).toMatchObject({
      transition_id: 'attendance_policy.publish',
      catalogue_operation_id: 'attendance.policy.publish',
      from_state: 'draft',
      to_state: 'published',
      capability: 'attendance.policy.publish',
      scope: { tenant: 'required', leaf_school: 'required' },
      version_rule: { base_version: 'required' },
    });
  });

  it('FR-005 carries invariants, transaction boundary, audit, effect cardinality, recovery, retention and signals', () => {
    const [aggregate] = PUBLISHED_WORKFLOW_CONTRACT.aggregates;
    const entry = PUBLISHED_WORKFLOW_CONTRACT.transitions[0];
    expect(aggregate.invariants.length).toBeGreaterThan(0);
    expect(entry).toMatchObject({
      transaction_boundary: expect.any(String),
      audit_event: 'workflow.transition.committed',
      effect_cardinality: 'NONE',
      recovery: expect.any(String),
      retention_class: expect.any(String),
      signals: { threshold: 'PENDING_MEASUREMENT' },
    });
    expect(entry.signals.owner).not.toBe('');
    expect(entry.signals.runbook).not.toBe('');
  });

  it.each([
    [
      'duplicate transition id',
      { ...WORKFLOW_CONTRACT_DEFINITION, transitions: [base, base] },
      'duplicate transition id',
    ],
    [
      'from_state not declared',
      withEntry({ from_state: 'ghost' }),
      'from_state is not declared',
    ],
    [
      'to_state not declared',
      withEntry({ to_state: 'ghost' }),
      'to_state is not declared',
    ],
    [
      'undeclared aggregate',
      withEntry({ aggregate_id: 'nobody' }),
      'aggregate is not declared',
    ],
    [
      'missing scope predicate',
      withEntry({
        scope: { tenant: 'required', leaf_school: 'required', resource: '' },
      }),
      'scope predicate is missing',
    ],
    [
      'missing base version rule',
      withEntry({
        version_rule: {
          base_version: 'none',
          dependency_versions: [],
          policy_version: 'none',
        },
      }),
      'base version rule is missing',
    ],
    [
      'missing signal owner',
      withEntry({
        signals: { owner: '', runbook: 'r', threshold: 'PENDING_MEASUREMENT' },
      }),
      'owner and runbook are required',
    ],
    [
      'unrecognised effect cardinality',
      withEntry({ effect_cardinality: 'MANY' }),
      'effect cardinality is not recognised',
    ],
  ])(
    'FR-004 fails the build for %s (no silent merge)',
    (_label, definition, problem) => {
      expect(() => buildWorkflowTransitionContract(definition)).toThrow(
        WorkflowContractDefinitionError,
      );
      expect(() => buildWorkflowTransitionContract(definition)).toThrow(
        problem,
      );
    },
  );

  it('digests differ when any entry changes and are stable otherwise', () => {
    const again = buildWorkflowTransitionContract(WORKFLOW_CONTRACT_DEFINITION);
    const changed = buildWorkflowTransitionContract(
      withEntry({ to_state: 'superseded' }),
    );
    expect(again.digest).toBe(PUBLISHED_WORKFLOW_CONTRACT.digest);
    expect(changed.digest).not.toBe(PUBLISHED_WORKFLOW_CONTRACT.digest);
  });
});
