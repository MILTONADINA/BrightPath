import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  renderWorkflowContractDocs,
  renderWorkflowContractJson,
} from './workflow-contract.export';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_CONTRACT_DEFINITION,
} from './workflow-contract.registry';
import { buildWorkflowTransitionContract } from './workflow-contract.builder';
import {
  detectWorkflowClientModelDivergence,
  projectWorkflowClientModel,
} from './workflow-contract.derive';

const BACKEND = resolve(__dirname, '../../..');
const read = (path: string) => readFileSync(resolve(BACKEND, path), 'utf8');

describe('workflow contract freshness (FR-006 / FR-008)', () => {
  it('FR-006 the committed JSON export is exactly what the contract generates', () => {
    expect(read('workflow-contract.json')).toBe(
      renderWorkflowContractJson(PUBLISHED_WORKFLOW_CONTRACT),
    );
  });

  it('FR-008 the committed diagram page is exactly what the contract generates', () => {
    expect(read('../docs/architecture/WORKFLOW_CONTRACT_DIAGRAMS.md')).toBe(
      renderWorkflowContractDocs(PUBLISHED_WORKFLOW_CONTRACT),
    );
  });

  it('FR-006 removing an entry makes the export stale, so the freshness check fails', () => {
    const removed = buildWorkflowTransitionContract({
      ...WORKFLOW_CONTRACT_DEFINITION,
      transitions: [],
    });
    expect(read('workflow-contract.json')).not.toBe(
      renderWorkflowContractJson(removed),
    );
  });

  it('FR-008 a hand-edited exported client model is detected against the contract', () => {
    const exported = JSON.parse(read('workflow-contract.json')) as {
      client_model: ReturnType<typeof projectWorkflowClientModel>;
    };
    expect(
      detectWorkflowClientModelDivergence(
        exported.client_model,
        PUBLISHED_WORKFLOW_CONTRACT,
      ),
    ).toEqual([]);
    const edited = {
      ...exported.client_model,
      operations: exported.client_model.operations.slice(1),
    };
    expect(
      detectWorkflowClientModelDivergence(edited, PUBLISHED_WORKFLOW_CONTRACT),
    ).toEqual(['missing_operation:attendance_policy.publish']);
  });
});
