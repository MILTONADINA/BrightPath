import { DisabledWebCeremonyProvider } from './ceremony-provider.port';
import { ceremonyUnavailable } from './ceremony-errors.helper';

describe('DisabledWebCeremonyProvider', () => {
  it('rejects every provider operation with the generic unavailable error', async () => {
    const p = new DisabledWebCeremonyProvider();
    const expected = ceremonyUnavailable();
    const calls = [
      p.setPassword(),
      p.verifyPassword(),
      p.deliverLink(),
      p.createEmailPasswordSubject(),
      p.enrollTotp(),
      p.verifyTotp(),
      p.removeFactor(),
    ];
    for (const call of calls) {
      await expect(call).rejects.toMatchObject({
        constructor: expected.constructor,
        message: expected.message,
      });
    }
  });
});
