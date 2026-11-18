import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  renderWorkflowContractDocs,
} from './workflow-contract.export';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
} from './workflow-contract.registry';

const BACKEND = resolve(__dirname, '../../..');
const read = (path: string) => readFileSync(resolve(BACKEND, path), 'utf8');

describe('workflow contract freshness (FR-006 / FR-008)', () => {

  it('FR-008 the committed diagram page is exactly what the contract generates', () => {
    expect(read('../docs/architecture/WORKFLOW_CONTRACT_DIAGRAMS.md')).toBe(
      renderWorkflowContractDocs(PUBLISHED_WORKFLOW_CONTRACT),
    );
  });


});
