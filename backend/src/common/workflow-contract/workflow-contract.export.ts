import {
  deriveWorkflowAcceptanceCases,
  projectWorkflowClientModel,
  renderWorkflowDiagram,
} from './workflow-contract.derive';
import type { WorkflowTransitionContract } from './workflow-contract.types';

/** Generated, freshness-gated JSON export (O-94-1); feeds clients and docs. */
export function renderWorkflowContractJson(
  contract: WorkflowTransitionContract,
): string {
  return `${JSON.stringify(
    {
      contract_version: contract.contract_version,
      digest: contract.digest,
      aggregates: contract.aggregates,
      transitions: contract.transitions,
      client_model: projectWorkflowClientModel(contract),
      acceptance_cases: deriveWorkflowAcceptanceCases(contract),
    },
    null,
    2,
  )}\n`;
}

/** Docs page generated from the same contract; carries the digest. */
export function renderWorkflowContractDocs(
  contract: WorkflowTransitionContract,
): string {
  return [
    '# Workflow transition contract diagrams',
    '',
    'Generated from `backend/src/common/workflow-contract/workflow-contract.registry.ts`.',
    'Never hand-edit: a diagram is a derived artifact and creates no authority.',
    `Regenerate with \`cd backend && npm run workflow-contract:export\`.`,
    '',
    '```mermaid',
    renderWorkflowDiagram(contract).trimEnd(),
    '```',
    '',
  ].join('\n');
}
