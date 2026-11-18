import { PUBLISHED_WORKFLOW_CONTRACT } from './workflow-contract.registry';
import { renderWorkflowContractDocs } from './workflow-contract.export';

describe('workflow contract docs export', () => {
  it('renders a mermaid page from the published contract', () => {
    const page = renderWorkflowContractDocs(PUBLISHED_WORKFLOW_CONTRACT);
    expect(page).toContain('# Workflow transition contract diagrams');
    expect(page).toContain('```mermaid');
  });
});
