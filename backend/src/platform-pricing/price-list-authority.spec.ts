import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { DenyAllPriceListAuthority } from './price-list-authority';

/**
 * FR-032: the default authority. Who the bound authority admits is proved over
 * the real chain in price-list.authority.repo-contract.test.ts.
 */
describe('price list authority default (FR-032)', () => {
  it.each(['assert', 'assertGranted'] as const)(
    '%s refuses both drafting and approving',
    async (method) => {
      const authority = new DenyAllPriceListAuthority();
      for (const capability of [
        'saas.catalog.manage',
        'saas.catalog.approve',
      ] as const) {
        const error: unknown = await authority[method](
          'operator-1',
          capability,
        ).then(
          () => null,
          (e: unknown) => e,
        );
        expect(error).toBeInstanceOf(DomainException);
        expect(error).toMatchObject({
          code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
          details: { capability },
        });
      }
    },
  );
});
