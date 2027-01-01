import { AuditFactUnavailableException } from '../../common/custody/audit-atomicity.helper';
import { isProvenNoEffect } from '../../common/errors/proven-no-effect-conflict.exception';
import { refusalWroteNothing } from './work-leave-no-effect.helper';

describe('J097 refusalWroteNothing', () => {
  const thrown = (error: unknown) =>
    refusalWroteNothing(() => Promise.reject(error as Error)).catch(
      (caught: unknown) => caught,
    );

  it('never claims nothing was written when the commit itself failed', async () => {
    const error = await thrown(
      new AuditFactUnavailableException('COMMIT', 'leave'),
    );
    expect(isProvenNoEffect(error)).toBe(false);
  });

  it('leaves an unknown error unmarked', async () => {
    expect(isProvenNoEffect(await thrown(new Error('connection lost')))).toBe(
      false,
    );
  });
});
