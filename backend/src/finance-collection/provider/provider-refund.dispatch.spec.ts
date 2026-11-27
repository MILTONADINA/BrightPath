import {
  dispatchProviderRefund,
  requireProviderRefundAdmission,
} from './provider-refund.helper';
import { PROVIDER_ROW } from './provider-admission.service';

const request = { effect_id: 'eff1', amount: '10.00', currency: 'KES' };
const admitted = (over: Record<string, unknown> = {}, initiate = jest.fn()) =>
  ({
    admission: { kind: 'refund', currency: 'KES', ...over },
    adapter: { initiate },
  }) as never;

describe('requireProviderRefundAdmission', () => {
  it('asks for the refund admission of the operation and the refund requirement row only', () => {
    const require = jest.fn().mockReturnValue({ ok: true });
    expect(
      requireProviderRefundAdmission({ require } as never, 'op.refund'),
    ).toEqual({ ok: true });
    expect(require).toHaveBeenCalledWith('op.refund', 'refund', [
      PROVIDER_ROW.REFUND,
    ]);
  });
});

describe('dispatchProviderRefund', () => {
  it('never calls the adapter for a non-refund admission', async () => {
    const initiate = jest.fn();
    await expect(
      dispatchProviderRefund(admitted({ kind: 'collect' }, initiate), request),
    ).resolves.toEqual({ state: 'failed_no_effect', provider_reference: null });
    expect(initiate).not.toHaveBeenCalled();
  });

  it('never calls the adapter when the currency differs from the admitted one', async () => {
    const initiate = jest.fn();
    await expect(
      dispatchProviderRefund(admitted({}, initiate), {
        ...request,
        currency: 'USD',
      }),
    ).resolves.toEqual({ state: 'failed_no_effect', provider_reference: null });
    expect(initiate).not.toHaveBeenCalled();
  });

  it('a provider that accepts the request is still indeterminate, never succeeded', async () => {
    const initiate = jest
      .fn()
      .mockResolvedValue({ kind: 'accepted', provider_reference: 'ref-1' });
    await expect(
      dispatchProviderRefund(admitted({}, initiate), request),
    ).resolves.toEqual({ state: 'indeterminate', provider_reference: 'ref-1' });
    expect(initiate).toHaveBeenCalledWith({
      admission: { kind: 'refund', currency: 'KES' },
      effect_id: 'eff1',
      amount: '10.00',
      currency: 'KES',
    });
  });

  it('only an answer proving no effect is failed_no_effect', async () => {
    const initiate = jest
      .fn()
      .mockResolvedValue({ kind: 'rejected_no_effect' });
    await expect(
      dispatchProviderRefund(admitted({}, initiate), request),
    ).resolves.toEqual({ state: 'failed_no_effect', provider_reference: null });
  });

  it('a thrown error is an unknown outcome and stays indeterminate (never retried as a new effect)', async () => {
    const initiate = jest.fn().mockRejectedValue(new Error('network'));
    await expect(
      dispatchProviderRefund(admitted({}, initiate), request),
    ).resolves.toEqual({ state: 'indeterminate', provider_reference: null });
    expect(initiate).toHaveBeenCalledTimes(1);
  });
});
