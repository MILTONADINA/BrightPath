import { operationCatalogue } from '../operation-catalogue';
import {
  OPERATION_CONTRACTS,
  type OperationContract,
  operationContractFor,
  operationContractProblems,
} from './operation-contracts';

/** INV-CONTRACT-029: per-operation declarations keyed by the catalogue. */
describe('operation contract registry (INV-CONTRACT-029)', () => {
  const catalogue = operationCatalogue();
  const read: OperationContract = {
    effect: { kind: 'NONE' },
    intentId: 'NOT_APPLICABLE',
    idempotencyKey: 'NOT_APPLICABLE',
    effectId: 'NOT_APPLICABLE',
    errorCodes: ['RELEASE_AUTHORITY_UNAVAILABLE'],
    reviewReceipt: null,
  };
  const write: OperationContract = {
    effect: { kind: 'ZERO_OR_ONE' },
    intentId: 'REQUIRED',
    idempotencyKey: 'REQUIRED',
    effectId: 'SERVER_ISSUED',
    errorCodes: ['IDEMPOTENCY_OUTCOME_INDETERMINATE'],
    reviewReceipt: null,
  };
  const graph: OperationContract = {
    ...write,
    effect: {
      kind: 'BOUNDED_GRAPH',
      nodes: ['student_created', 'guardian_linked'],
      maxEffects: 200,
    },
  };
  const id = 'http.HealthController.getHealth';

  it('validates the committed registry against the deployed catalogue', () => {
    expect(operationContractProblems(OPERATION_CONTRACTS, catalogue)).toEqual(
      [],
    );
  });

  it('accepts well-formed read, single-effect and bounded-graph declarations', () => {
    expect(
      operationContractProblems(
        { [id]: read, 'http.HealthController.getDetailedHealth': graph },
        catalogue,
      ),
    ).toEqual([]);
    expect(
      operationContractProblems(
        { 'http.JobQueueController.drain': write },
        catalogue,
      ),
    ).toEqual([]);
  });

  it('looks up declarations only by catalogued identifier', () => {
    const contracts = { [id]: read };
    expect(operationContractFor(contracts, id)).toBe(read);
    expect(operationContractFor(contracts, 'http.Ghost.x')).toBeUndefined();
    expect(operationContractFor(contracts, 'toString')).toBeUndefined();
  });

  it.each([
    ['an orphan key', { 'http.Ghost.handler': read }],
    [
      'a read that requires an intent',
      { [id]: { ...read, intentId: 'REQUIRED' as const } },
    ],
    [
      'a read that requires an idempotency key',
      { [id]: { ...read, idempotencyKey: 'REQUIRED' as const } },
    ],
    [
      'a read that issues an effect identity',
      { [id]: { ...read, effectId: 'SERVER_ISSUED' as const } },
    ],
    [
      'an effect without an intent',
      { [id]: { ...write, intentId: 'NOT_APPLICABLE' as const } },
    ],
    [
      'an effect without an idempotency key',
      { [id]: { ...write, idempotencyKey: 'NOT_APPLICABLE' as const } },
    ],
    [
      'an effect without a server effect identity',
      { [id]: { ...write, effectId: 'NOT_APPLICABLE' as const } },
    ],
    [
      'an effect without an indeterminate-outcome code',
      { [id]: { ...write, errorCodes: ['RELEASE_AUTHORITY_UNAVAILABLE'] } },
    ],
    [
      'an unregistered error code',
      { [id]: { ...read, errorCodes: ['NOT_A_CODE'] } },
    ],
    [
      'a repeated error code',
      {
        [id]: {
          ...read,
          errorCodes: [
            'RELEASE_AUTHORITY_UNAVAILABLE',
            'RELEASE_AUTHORITY_UNAVAILABLE',
          ],
        },
      },
    ],
    [
      'a bounded graph with no nodes',
      {
        [id]: {
          ...graph,
          effect: { kind: 'BOUNDED_GRAPH' as const, nodes: [], maxEffects: 1 },
        },
      },
    ],
    [
      'a bounded graph with duplicate nodes',
      {
        [id]: {
          ...graph,
          effect: {
            kind: 'BOUNDED_GRAPH' as const,
            nodes: ['a_node', 'a_node'],
            maxEffects: 2,
          },
        },
      },
    ],
    [
      'a bounded graph with a malformed node',
      {
        [id]: {
          ...graph,
          effect: {
            kind: 'BOUNDED_GRAPH' as const,
            nodes: ['Bad Node'],
            maxEffects: 2,
          },
        },
      },
    ],
    [
      'a bounded graph with an infinite maximum',
      {
        [id]: {
          ...graph,
          effect: {
            kind: 'BOUNDED_GRAPH' as const,
            nodes: ['a_node'],
            maxEffects: Number.POSITIVE_INFINITY,
          },
        },
      },
    ],
    [
      'a bounded graph whose maximum is below its node count',
      {
        [id]: {
          ...graph,
          effect: {
            kind: 'BOUNDED_GRAPH' as const,
            nodes: ['a_node', 'b_node'],
            maxEffects: 1,
          },
        },
      },
    ],
    [
      'an unknown effect kind',
      { [id]: { ...read, effect: { kind: 'MANY' } as never } },
    ],
    ['an empty review receipt', { [id]: { ...read, reviewReceipt: '' } }],
  ])('rejects %s', (_label, contracts) => {
    expect(
      operationContractProblems(
        contracts as Record<string, OperationContract>,
        catalogue,
      ).length,
    ).toBeGreaterThan(0);
  });
});
