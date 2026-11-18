/**
 * Regenerates backend/workflow-contract.json and the diagram docs page from the
 * TypeScript contract (the single source, O-94-1). Freshness is checked by
 * src/common/workflow-contract/workflow-contract-freshness.spec.ts.
 */
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { PUBLISHED_WORKFLOW_CONTRACT } from '../src/common/workflow-contract/workflow-contract.registry';
import {
  renderWorkflowContractDocs,
  renderWorkflowContractJson,
} from '../src/common/workflow-contract/workflow-contract.export';

writeFileSync(
  resolve(__dirname, '../workflow-contract.json'),
  renderWorkflowContractJson(PUBLISHED_WORKFLOW_CONTRACT),
);
writeFileSync(
  resolve(__dirname, '../../docs/architecture/WORKFLOW_CONTRACT_DIAGRAMS.md'),
  renderWorkflowContractDocs(PUBLISHED_WORKFLOW_CONTRACT),
);
