import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { WORKFLOW_TRANSITION_IDS } from './workflow-contract.registry';
import { WorkflowTransitionService } from './workflow-transition.service';
import {
  WORKFLOW_CONTRACT_CAPABILITIES,
  workflowContractCapabilityGranted,
} from '../capabilities/workflow-contract.capabilities';

const ID = WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH;

describe('WorkflowTransitionService', () => {
  const service = new WorkflowTransitionService();

  it('FR-007 assertBound answers an unknown transition or never-published version with the typed refusal and no details', () => {
    for (const [id, version, code, status] of [
      [
        'gone.transition',
        undefined,
        ErrorCode.WORKFLOW_TRANSITION_UNKNOWN,
        422,
      ],
      [ID, '404', ErrorCode.WORKFLOW_VERSION_UNKNOWN, 422],
    ] as const) {
      let refusal: unknown;
      try {
        service.assertBound(id, version);
      } catch (error) {
        refusal = error;
      }
      expect(refusal).toBeInstanceOf(DomainException);
      const typed = refusal as DomainException;
      expect(typed.code).toBe(code);
      expect(typed.getStatus()).toBe(status);
      expect(typed.details).toBeUndefined();
      expect(JSON.stringify(typed.getResponse())).not.toMatch(
        /draft|published|superseded/,
      );
    }
    expect(service.assertBound(ID, '1').transition_id).toBe(ID);
  });

  it('US-94.3 report-only adoption logs but admits a stale base version, while unknown ids are always refused', () => {
    expect(
      service.admit({
        transition_id: ID,
        current_state: 'draft',
        current_version: 4,
        base_version: 1,
      }),
    ).toBeNull();
    expect(() =>
      service.admit({
        transition_id: 'gone',
        current_state: 'draft',
        current_version: 1,
        base_version: 1,
      }),
    ).toThrow(DomainException);
    expect(
      service.admit({
        transition_id: ID,
        current_state: 'draft',
        current_version: 4,
        base_version: 4,
      })?.transition_id,
    ).toBe(ID);
  });

  it('OWNER-GRANT-001 is undecided: no role holds any feature 94 capability', () => {
    expect(Array.from(WORKFLOW_CONTRACT_CAPABILITIES).length).toBeGreaterThan(
      0,
    );
    for (const capability of WORKFLOW_CONTRACT_CAPABILITIES) {
      expect(
        workflowContractCapabilityGranted(capability, ['owner', 'admin', '*']),
      ).toBe(false);
    }
  });
});
