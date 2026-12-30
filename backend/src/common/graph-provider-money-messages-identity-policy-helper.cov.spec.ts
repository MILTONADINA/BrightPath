import {
  isTerminalState,
  namespacedId,
  operationKeyId,
} from './graph-provider-money-messages-identity-policy-helper';

describe('provider identity key helpers', () => {
  it('builds stable operation and namespace ids', () => {
    expect(operationKeyId({ family: 'MONEY', operation: 'collect' })).toBe(
      'MONEY:collect',
    );
    expect(namespacedId('intent', 'idem-test-1')).toBe('op-intent:idem-test-1');
    expect(isTerminalState('SUCCEEDED')).toBe(true);
  });
});
