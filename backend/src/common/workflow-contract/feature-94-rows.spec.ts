import { DomainException } from '../errors/domain.exception';
import { ERROR_STATUS_MAP, ErrorCode } from '../errors/error-codes';
import {
  decideWorkflowOutcomeReachability,
  evaluateWorkflowOutcomeAdmission,
  workflowDeclarationForEntry,
  type WorkflowOutcomeDeclaration,
} from '../graph-workflow-contract-policy-helper';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from './workflow-contract.approved-rows';
import {
  buildWorkflowTransitionContract,
  WorkflowContractDefinitionError,
} from './workflow-contract.builder';
import {
  checkWorkflowAcceptanceCoverage,
  deriveWorkflowAcceptanceCases,
  detectWorkflowClientModelDivergence,
  detectWorkflowDiagramDivergence,
  projectWorkflowClientModel,
  renderWorkflowDiagram,
  workflowContractWithout,
} from './workflow-contract.derive';
import {
  PUBLISHED_WORKFLOW_CONTRACT as CONTRACT,
  WORKFLOW_CONTRACT_DEFINITION as DEFINITION,
  WORKFLOW_TRANSITION_IDS,
} from './workflow-contract.registry';
import { WORKFLOW_EFFECT_CARDINALITIES } from './workflow-contract.types';
import { enforceWorkflowTransition } from './workflow-transition-enforcement.helper';
import { WorkflowTransitionService } from './workflow-transition.service';

const ID = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;
const entry = CONTRACT.transitions[0];
const decl = (
  over: Partial<WorkflowOutcomeDeclaration>,
): WorkflowOutcomeDeclaration => ({
  declaration_id: 'happy-path',
  owning_requirement_id: null,
  actors: [],
  thresholds: [],
  providers: [],
  sanctions: [],
  schedules: [],
  ...over,
});
const refusalOf = (fn: () => unknown): DomainException => {
  try {
    fn();
  } catch (error) {
    return error as DomainException;
  }
  throw new Error('expected a refusal');
};

describe('feature 94 row proofs', () => {
  it('BP-BLUEPRINT-0464-001 FR-001 a happy-path diagram or candidate row with no owning approved row creates no admitted outcome', () => {
    const noRow = evaluateWorkflowOutcomeAdmission(
      decl({ actors: ['attendance.policy.publish'] }),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(noRow).toMatchObject({
      verdict: 'refused',
      missing_owning_row: true,
      enabled_in_profiles: [],
    });
    const candidate = WORKFLOW_APPROVED_ATOMIC_ROWS.map((row) => ({
      ...row,
      disposition: 'CANDIDATE' as never,
    }));
    expect(
      evaluateWorkflowOutcomeAdmission(
        workflowDeclarationForEntry(entry),
        candidate,
      ),
    ).toMatchObject({ verdict: 'refused', missing_owning_row: true });
    expect(
      evaluateWorkflowOutcomeAdmission(
        workflowDeclarationForEntry(entry),
        WORKFLOW_APPROVED_ATOMIC_ROWS,
      ),
    ).toMatchObject({ verdict: 'admitted_spec_only', enabled_in_profiles: [] });
  });

  it('BP-BLUEPRINT-0464-001 FR-002 refuses an unapproved element, names each one, and leaves no reachable success path', () => {
    const admission = evaluateWorkflowOutcomeAdmission(
      decl({
        owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
        actors: ['attendance.policy.publish', 'registrar'],
        thresholds: ['80_percent'],
        schedules: ['daily_0800'],
      }),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(admission.verdict).toBe('refused');
    expect(admission.unapproved_elements).toEqual([
      { kind: 'actor', name: 'registrar' },
      { kind: 'threshold', name: '80_percent' },
      { kind: 'schedule', name: 'daily_0800' },
    ]);
    expect(admission.enabled_in_profiles).toEqual([]);
    for (const restricted of [true, false]) {
      expect(
        decideWorkflowOutcomeReachability({
          admission,
          releaseRestrictedRuntime: restricted,
        }),
      ).toEqual({ reachable: false, reason: 'declaration_refused' });
    }
  });

  it('BP-BLUEPRINT-0464-001 FR-003 a flag, plan string or role label cannot simulate the absent signed decision', () => {
    const forged = {
      ...workflowDeclarationForEntry(entry),
      signed_decision: 'present',
      plan: 'enterprise',
      role: 'platform_admin',
    } as WorkflowOutcomeDeclaration;
    const admission = evaluateWorkflowOutcomeAdmission(
      forged,
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(admission.signed_decision).toBe('absent');
    expect(
      decideWorkflowOutcomeReachability({
        admission,
        releaseRestrictedRuntime: true,
      }),
    ).toEqual({ reachable: false, reason: 'release_authority_unavailable' });
    expect(
      decideWorkflowOutcomeReachability({
        admission,
        releaseRestrictedRuntime: false,
      }),
    ).toEqual({ reachable: false, reason: 'no_profile_enables_outcome' });
  });

  it('BP-BLUEPRINT-0465-001 FR-004 publishes ids, closed states and per-transition authority, scope and version rules, and refuses an undeclared state', () => {
    expect(CONTRACT.digest).toMatch(/^sha256:/);
    expect(entry).toMatchObject({
      transition_id: ID,
      catalogue_operation_id: 'attendance.policy.publish',
      capability: 'attendance.policy.publish',
      scope: { tenant: 'required', leaf_school: 'required' },
      version_rule: { base_version: 'required' },
      separation_of_duty: expect.any(String),
    });
    const states = CONTRACT.aggregates[0].states;
    expect(states).toEqual(expect.arrayContaining(['draft', 'published']));
    expect(states).toContain(entry.from_state);
    expect(states).toContain(entry.to_state);
    const bad = {
      ...DEFINITION,
      transitions: [{ ...entry, to_state: 'ghost' }],
    };
    expect(() => buildWorkflowTransitionContract(bad)).toThrow(
      WorkflowContractDefinitionError,
    );
    const noScope = {
      ...DEFINITION,
      transitions: [{ ...entry, scope: { ...entry.scope, resource: '' } }],
    };
    expect(() => buildWorkflowTransitionContract(noScope)).toThrow(
      /scope predicate is missing/,
    );
  });

  it('BP-BLUEPRINT-0465-001 FR-005 each entry states invariants, transaction, audit, effect cardinality, recovery and signals, and the builder refuses omissions', () => {
    expect(CONTRACT.aggregates[0].invariants.length).toBeGreaterThan(0);
    expect(WORKFLOW_EFFECT_CARDINALITIES).toContain(entry.effect_cardinality);
    expect(entry.transaction_boundary).not.toBe('');
    expect(entry.audit_event).toBe('workflow.transition.committed');
    expect(entry.idempotency.replay).not.toBe('');
    expect(entry.signals).toMatchObject({ threshold: 'PENDING_MEASUREMENT' });
    const without = (patch: object) =>
      buildWorkflowTransitionContract({
        ...DEFINITION,
        transitions: [{ ...entry, ...patch }],
      });
    expect(() => without({ transaction_boundary: '' })).toThrow(
      /transaction boundary is missing/,
    );
    expect(() => without({ recovery: ' ' })).toThrow(
      /correction\/recovery is missing/,
    );
    expect(() =>
      without({ signals: { ...entry.signals, runbook: '' } }),
    ).toThrow(/owner and runbook are required/);
    expect(() => without({ effect_cardinality: 'MANY' })).toThrow(
      /effect cardinality is not recognised/,
    );
  });

  it('BP-BLUEPRINT-0465-001 FR-006 removing an entry makes the handler guard, client model and acceptance all refuse that transition', () => {
    const service = new WorkflowTransitionService();
    expect(service.assertBound(ID).transition_id).toBe(ID);
    const removed = workflowContractWithout(
      CONTRACT,
      ID,
      buildWorkflowTransitionContract,
    );
    expect(removed.transitions).toEqual([]);
    expect(projectWorkflowClientModel(removed).operations).toEqual([]);
    expect(
      detectWorkflowClientModelDivergence(
        projectWorkflowClientModel(CONTRACT),
        removed,
      ),
    ).toEqual(
      expect.arrayContaining(['digest_mismatch', `extra_operation:${ID}`]),
    );
    expect(deriveWorkflowAcceptanceCases(removed)).toEqual([]);
    expect(checkWorkflowAcceptanceCoverage([ID], removed)).toEqual([
      `anchor_without_entry:${ID}`,
    ]);
    expect(checkWorkflowAcceptanceCoverage([ID], CONTRACT)).toEqual([]);
  });

  it('BP-BLUEPRINT-0466-001 FR-007 fails closed with the typed envelope on unknown transition, version, state and stale base version without inferring from a label', () => {
    const service = new WorkflowTransitionService();
    const cases: [() => unknown, ErrorCode][] = [
      [
        () => service.assertBound('gone.transition'),
        ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
      ],
      [
        () => service.assertBound('published'),
        ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
      ],
      [
        () => service.assertBound('2026-01-01T00:00:00Z'),
        ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
      ],
      [() => service.assertBound(ID, '99'), ErrorCode.WORKFLOW_VERSION_UNKNOWN],
      [
        () =>
          enforceWorkflowTransition({
            transition_id: ID,
            current_state: 'archived',
            current_version: 1,
            base_version: 1,
          }),
        ErrorCode.WORKFLOW_STATE_UNKNOWN,
      ],
      [
        () =>
          enforceWorkflowTransition({
            transition_id: ID,
            current_state: 'draft',
            current_version: 5,
            base_version: 4,
          }),
        ErrorCode.WORKFLOW_VERSION_STALE,
      ],
    ];
    for (const [call, code] of cases) {
      const refusal = refusalOf(call);
      expect(refusal.code).toBe(code);
      expect(refusal.getStatus()).toBe(ERROR_STATUS_MAP[code]);
      expect(refusal.details).toBeUndefined();
      expect(JSON.stringify(refusal.getResponse())).not.toMatch(
        /draft|published|superseded/,
      );
    }
    expect(ERROR_STATUS_MAP[ErrorCode.WORKFLOW_VERSION_STALE]).toBe(409);
    expect(ERROR_STATUS_MAP[ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED]).toBe(
      409,
    );
  });

  it('BP-BLUEPRINT-0466-001 FR-008 a mutated client-only diagram or model changes nothing the server accepts and every hand edit is detected', () => {
    const service = new WorkflowTransitionService();
    const diagram = renderWorkflowDiagram(CONTRACT);
    const forgedDiagram = `${diagram}  published --> draft: attendance_policy.unpublish\n`;
    expect(detectWorkflowDiagramDivergence(diagram, CONTRACT)).toBe(false);
    expect(detectWorkflowDiagramDivergence(forgedDiagram, CONTRACT)).toBe(true);
    expect(
      refusalOf(() => service.assertBound('attendance_policy.unpublish')).code,
    ).toBe(ErrorCode.WORKFLOW_TRANSITION_UNKNOWN);
    const model = projectWorkflowClientModel(CONTRACT);
    const forged = {
      ...model,
      operations: [
        { ...model.operations[0], path: 'attendance/policies/:id/force' },
      ],
    };
    expect(detectWorkflowClientModelDivergence(forged, CONTRACT)).toEqual([
      'operation_edited',
    ]);
    expect(detectWorkflowClientModelDivergence(model, CONTRACT)).toEqual([]);
    expect(service.assertBound(ID).handler.path).toBe(
      'attendance/policies/:id/publish',
    );
  });
});
