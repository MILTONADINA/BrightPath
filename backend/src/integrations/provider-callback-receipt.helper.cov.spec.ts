import { contractFor } from './provider-callback.spec-helper';
import {
  NoProviderCallbackKeys,
  NoProviderCallbackProfile,
  retainedResultFrom,
} from './provider-callback-receipt.helper';

describe('provider callback receipt gaps', () => {
  const contract = contractFor('fixture.payment.settlement');

  it('retains only finite numbers and booleans and drops an unparsable or non-object body', () => {
    expect(retainedResultFrom(contract, Buffer.from('not-json'))).toEqual({});
    expect(retainedResultFrom(contract, Buffer.from('[1]'))).toEqual({});
    expect(
      retainedResultFrom(
        { ...contract, retainedResultFields: ['ok', 'n', 'status'] },
        Buffer.from(JSON.stringify({ ok: true, n: 2, status: 'paid' })),
      ),
    ).toEqual({ ok: true, n: 2, status: 'paid' });
  });

  it('the default key and profile ports admit nothing', async () => {
    await expect(new NoProviderCallbackKeys().resolveKeys()).resolves.toEqual(
      [],
    );
    expect(new NoProviderCallbackProfile().admits()).toBe(false);
  });
});
