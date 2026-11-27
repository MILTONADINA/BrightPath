import { ErrorCode } from './errors/error-codes';
import {
  decideWorkflowBinding,
  decideWorkflowOutcomeReachability,
  decideWorkflowTransition,
  deriveWorkflowAcceptanceCases,
  detectWorkflowClientModelDivergence,
  detectWorkflowDiagramDivergence,
  evaluateWorkflowOutcomeAdmission,
  projectWorkflowClientModel,
  renderWorkflowDiagram,
  workflowDeclarationForEntry,
  type WorkflowOutcomeDeclaration,
} from './graph-workflow-contract-policy-helper';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from './workflow-contract/workflow-contract.approved-rows';
import { buildWorkflowTransitionContract } from './workflow-contract/workflow-contract.builder';
import {
  checkWorkflowAcceptanceCoverage,
  workflowContractWithout,
} from './workflow-contract/workflow-contract.derive';
import {
  PUBLISHED_WORKFLOW_CONTRACT as CONTRACT,
  WORKFLOW_PUBLISHED_CONTRACT_VERSIONS as PUBLISHED,
  WORKFLOW_TRANSITION_IDS,
} from './workflow-contract/workflow-contract.registry';

const ID = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;
const declaration = (
  over: Partial<WorkflowOutcomeDeclaration>,
): WorkflowOutcomeDeclaration => ({
  declaration_id: 'diagram-1',
  owning_requirement_id: null,
  actors: [],
  thresholds: [],
  providers: [],
  sanctions: [],
  schedules: [],
  ...over,
});
const okRequest = {
  transition_id: ID,
  current_state: 'draft',
  current_version: 3,
  base_version: 3,
};

describe('Graph workflow-contract policy helper', () => {
  it('BP-BLUEPRINT-0464-AC-001 refuses a happy-path declaration containing an unapproved actor or threshold and names each gap', () => {
    const result = evaluateWorkflowOutcomeAdmission(
      declaration({ actors: ['registrar'], thresholds: ['80_percent'] }),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(result.verdict).toBe('refused');
    expect(result.missing_owning_row).toBe(true);
    expect(result.unapproved_elements).toEqual([
      { kind: 'actor', name: 'registrar' },
      { kind: 'threshold', name: '80_percent' },
    ]);
    expect(result.enabled_in_profiles).toEqual([]);
  });

  it('BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance', () => {
    const removed = workflowContractWithout(
      CONTRACT,
      ID,
      buildWorkflowTransitionContract,
    );
    expect(decideWorkflowBinding(removed, PUBLISHED, ID)).toMatchObject({
      ok: false,
      code: ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
    });
    expect(
      projectWorkflowClientModel(removed).operations.map(
        (o) => o.transition_id,
      ),
    ).not.toContain(ID);
    expect(deriveWorkflowAcceptanceCases(removed)).toEqual([]);
    expect(checkWorkflowAcceptanceCoverage([ID], removed)).toEqual([
      `anchor_without_entry:${ID}`,
    ]);
    expect(checkWorkflowAcceptanceCoverage([ID], CONTRACT)).toEqual([]);
  });

  it('BP-BLUEPRINT-0466-AC-001 rejects unknown transition or version and ignores a mutated client-only diagram', () => {
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        transition_id: 'made.up',
      }),
    ).toMatchObject({ code: ErrorCode.WORKFLOW_TRANSITION_UNKNOWN });
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        asserted_contract_version: '99',
      }),
    ).toMatchObject({ code: ErrorCode.WORKFLOW_VERSION_UNKNOWN });
    const before = decideWorkflowTransition(CONTRACT, PUBLISHED, okRequest);
    const edited = `${renderWorkflowDiagram(CONTRACT)}  published --> draft: forged\n`;
    expect(detectWorkflowDiagramDivergence(edited, CONTRACT)).toBe(true);
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        current_state: 'published',
        transition_id: 'forged',
      }),
    ).toMatchObject({ ok: false });
    expect(decideWorkflowTransition(CONTRACT, PUBLISHED, okRequest)).toEqual(
      before,
    );
  });

  it('FR-001 admits a declaration only through the approved atomic row that names it', () => {
    const entry = CONTRACT.transitions[0];
    const result = evaluateWorkflowOutcomeAdmission(
      workflowDeclarationForEntry(entry),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(result).toMatchObject({
      verdict: 'admitted_spec_only',
      owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
      unapproved_elements: [],
    });
    const otherRow = [
      { ...WORKFLOW_APPROVED_ATOMIC_ROWS[0], requirement_id: 'BP-OTHER-001' },
    ];
    expect(
      evaluateWorkflowOutcomeAdmission(
        workflowDeclarationForEntry(entry),
        otherRow,
      ),
    ).toMatchObject({ verdict: 'refused', missing_owning_row: true });
  });

  it('FR-002 names every unapproved actor, threshold, provider, sanction and schedule and never marks the outcome enabled', () => {
    const result = evaluateWorkflowOutcomeAdmission(
      declaration({
        owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
        actors: ['attendance.policy.publish', 'principal'],
        thresholds: ['40_hours'],
        providers: ['sms-vendor'],
        sanctions: ['suspension'],
        schedules: ['daily_0800'],
      }),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(result.verdict).toBe('refused');
    expect(result.missing_owning_row).toBe(false);
    expect(result.unapproved_elements.map((e) => e.kind)).toEqual([
      'actor',
      'threshold',
      'provider',
      'sanction',
      'schedule',
    ]);
    expect(result.enabled_in_profiles).toEqual([]);
  });

  it('FR-002 refuses partial approval: an approved actor with an unapproved threshold is not admitted', () => {
    const result = evaluateWorkflowOutcomeAdmission(
      declaration({
        owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
        actors: ['attendance.policy.publish'],
        thresholds: ['50_percent'],
      }),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(result.verdict).toBe('refused');
    expect(result.unapproved_elements).toEqual([
      { kind: 'threshold', name: '50_percent' },
    ]);
  });

  it('FR-003 keeps release authority an additional condition and never reachable from a declaration', () => {
    const admitted = evaluateWorkflowOutcomeAdmission(
      workflowDeclarationForEntry(CONTRACT.transitions[0]),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(admitted.signed_decision).toBe('absent');
    expect(
      decideWorkflowOutcomeReachability({
        admission: admitted,
        releaseRestrictedRuntime: true,
      }),
    ).toEqual({ reachable: false, reason: 'release_authority_unavailable' });
    expect(
      decideWorkflowOutcomeReachability({
        admission: admitted,
        releaseRestrictedRuntime: false,
      }),
    ).toEqual({ reachable: false, reason: 'no_profile_enables_outcome' });
    const refused = evaluateWorkflowOutcomeAdmission(
      declaration({ actors: ['x'] }),
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    expect(
      decideWorkflowOutcomeReachability({
        admission: refused,
        releaseRestrictedRuntime: false,
      }).reason,
    ).toBe('declaration_refused');
  });

  it('FR-007 refuses unknown state, stale or missing base version and a state that does not permit the transition', () => {
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, okRequest),
    ).toMatchObject({ ok: true });
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        current_state: 'archived',
      }),
    ).toMatchObject({ code: ErrorCode.WORKFLOW_STATE_UNKNOWN });
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        base_version: 2,
      }),
    ).toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
      reconcile: 'reload_and_retry',
    });
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        base_version: null,
      }),
    ).toMatchObject({ code: ErrorCode.WORKFLOW_VERSION_STALE });
    expect(
      decideWorkflowTransition(CONTRACT, PUBLISHED, {
        ...okRequest,
        current_state: 'published',
      }),
    ).toMatchObject({ code: ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED });
  });

  it('FR-008 detects a hand-edited client model and a hand-edited diagram', () => {
    const model = projectWorkflowClientModel(CONTRACT);
    expect(detectWorkflowClientModelDivergence(model, CONTRACT)).toEqual([]);
    const forged = {
      ...model,
      operations: [
        ...model.operations,
        {
          catalogue_operation_id: 'x.y',
          transition_id: 'x.forged',
          method: 'POST',
          path: 'x',
        },
      ],
    };
    expect(detectWorkflowClientModelDivergence(forged, CONTRACT)).toEqual([
      'extra_operation:x.forged',
    ]);
    const staleDigest = { ...model, contract_digest: 'sha256:old' };
    expect(detectWorkflowClientModelDivergence(staleDigest, CONTRACT)).toEqual([
      'digest_mismatch',
    ]);
    expect(
      detectWorkflowDiagramDivergence(
        renderWorkflowDiagram(CONTRACT),
        CONTRACT,
      ),
    ).toBe(false);
  });
});
