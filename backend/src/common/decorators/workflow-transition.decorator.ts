import { SetMetadata } from '@nestjs/common';
import { WORKFLOW_TRANSITION_IDS } from '../workflow-contract/workflow-contract.registry';

export const WORKFLOW_TRANSITION_KEY = 'workflowTransitionId';

/**
 * Binds a handler to one contract entry. The argument is a compile-time key of
 * the published contract's id table; the id is never read from a request, so a
 * client cannot select an operation, transition or contract version as
 * authority. Removing the id from the registry fails the build here.
 */
export const WorkflowTransition = (key: keyof typeof WORKFLOW_TRANSITION_IDS) =>
  SetMetadata(WORKFLOW_TRANSITION_KEY, WORKFLOW_TRANSITION_IDS[key]);
