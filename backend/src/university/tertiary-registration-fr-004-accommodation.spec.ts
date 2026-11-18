import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../common/errors';
import { TertiaryRegistrationAccommodationController } from './tertiary-registration-accommodation.controller';

describe('FR-004 registration accommodation records stay disabled', () => {
  const controller = new TertiaryRegistrationAccommodationController();

  it.each(['record', 'list'] as const)(
    'FR-004 %s denies with RELEASE.OPERATION.DISABLED and writes nothing',
    (method) => {
      expect(() => controller[method]()).toThrow(
        expect.objectContaining({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
          getStatus: expect.any(Function),
        }),
      );
      try {
        controller[method]();
      } catch (error) {
        expect((error as { getStatus: () => number }).getStatus()).toBe(
          HttpStatus.NOT_FOUND,
        );
      }
    },
  );
});
