import {
  EMPTY_PUSH_DELIVERY_STATE,
  PushDeliveryEvent,
  applyPushDeliveryEvent,
  describePushDelivery,
} from './push-delivery-state.helper';

const t = (s: number) => new Date(Date.UTC(2026, 10, 10, 0, 0, s));
const run = (events: PushDeliveryEvent[]) =>
  events.reduce(applyPushDeliveryEvent, EMPTY_PUSH_DELIVERY_STATE);

describe('FR-029 provider-accepted / woke / read are three states', () => {
  it('provider acceptance alone is not a wake or a read', () => {
    const d = describePushDelivery(
      run([{ kind: 'PROVIDER_ACCEPTED', at: t(1) }]),
    );
    expect(d).toEqual({
      providerAccepted: true,
      woke: false,
      read: false,
      label: 'PROVIDER_ACCEPTED',
    });
  });

  it('a wake does not imply a read', () => {
    const d = describePushDelivery(
      run([
        { kind: 'PROVIDER_ACCEPTED', at: t(1) },
        { kind: 'DEVICE_WOKE', at: t(2) },
      ]),
    );
    expect(d.label).toBe('WOKE');
    expect(d.read).toBe(false);
  });

  it('a reordered read callback does not invent acceptance or wake', () => {
    const d = describePushDelivery(
      run([{ kind: 'AUTHENTICATED_READ', at: t(3), principalEligible: true }]),
    );
    expect(d).toEqual({
      providerAccepted: false,
      woke: false,
      read: true,
      label: 'READ',
    });
  });

  it('an ineligible (revoked) read cannot record acknowledgement', () => {
    const d = describePushDelivery(
      run([
        { kind: 'PROVIDER_ACCEPTED', at: t(1) },
        { kind: 'AUTHENTICATED_READ', at: t(2), principalEligible: false },
      ]),
    );
    expect(d.read).toBe(false);
  });

  it('duplicate and out-of-order callbacks keep the earliest fact', () => {
    const s = run([
      { kind: 'DEVICE_WOKE', at: t(5) },
      { kind: 'DEVICE_WOKE', at: t(2) },
      { kind: 'DEVICE_WOKE', at: t(9) },
    ]);
    expect(s.wokeAt).toEqual(t(2));
  });
});
