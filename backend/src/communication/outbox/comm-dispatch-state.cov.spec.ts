import { dispatchOutcome } from './comm-dispatch-state.helper';

describe('dispatchOutcome', () => {
  it.each([
    ['failed', null, 'failed'],
    ['indeterminate', null, 'indeterminate'],
    ['suppressed', null, 'suppressed'],
    ['queued', null, 'pending'],
    ['dispatching', null, 'pending'],
    ['accepted', 'delivered', 'delivered'],
    ['accepted', 'undelivered', 'undelivered'],
    ['accepted', null, 'accepted'],
  ])('state %s / delivery %s -> %s', (state, delivery, expected) => {
    expect(dispatchOutcome({ state, delivery_state: delivery })).toBe(expected);
  });
});
