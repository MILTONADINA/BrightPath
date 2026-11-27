import {
  checkWorkflowAcceptanceCoverage,
  detectWorkflowClientModelDivergence,
  findWorkflowBindingOrphans,
  projectWorkflowClientModel,
} from './workflow-contract.derive';

const entry = (id: string, method = 'POST', path = `/x/${id}`) => ({
  transition_id: id,
  catalogue_operation_id: `op.${id}`,
  aggregate_id: 'agg',
  from_state: 'A',
  to_state: 'B',
  handler: { method, path },
});
const contract = (ids: string[]) =>
  ({
    digest: 'd1',
    contract_version: '1',
    aggregates: [],
    transitions: ids.map((i) => entry(i)),
  }) as never;

describe('workflow contract derive coverage gaps', () => {
  it('flags an operation edited in place with the same ids', () => {
    const c = contract(['t1']);
    const model = projectWorkflowClientModel(c);
    const edited = {
      ...model,
      operations: [{ ...model.operations[0], path: '/hacked' }],
    };
    expect(detectWorkflowClientModelDivergence(edited, c)).toEqual([
      'operation_edited',
    ]);
  });

  it('reports extra and missing operations', () => {
    const c = contract(['t1']);
    const model = projectWorkflowClientModel(contract(['t2']));
    expect(
      detectWorkflowClientModelDivergence(
        { ...model, contract_digest: 'd1' },
        c,
      ),
    ).toEqual(['extra_operation:t2', 'missing_operation:t1']);
  });

  it('reports anchors without entries and entries without anchors', () => {
    expect(checkWorkflowAcceptanceCoverage(['gone'], contract(['t1']))).toEqual(
      ['anchor_without_entry:gone', 'entry_without_anchor:t1'],
    );
  });

  it('reports orphan, mismatched, missing and duplicate handler bindings', () => {
    const c = contract(['t1', 't2', 't3']);
    const problems = findWorkflowBindingOrphans(c, [
      { transition_id: 't1', method: 'GET', path: '/x/t1' },
      { transition_id: 'zz', method: 'POST', path: '/zz' },
      { transition_id: 't3', method: 'POST', path: '/x/t3' },
      { transition_id: 't3', method: 'POST', path: '/x/t3' },
    ]);
    expect(problems).toEqual([
      'binding_route_mismatch:t1',
      'handler_without_entry:POST /zz',
      'entry_without_handler:t2',
      'entry_with_duplicate_handlers:t3',
    ]);
  });
});
