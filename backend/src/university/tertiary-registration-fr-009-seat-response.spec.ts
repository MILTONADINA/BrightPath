import { TertiaryRegistrationSeatController } from './tertiary-registration-seat.controller';
import { TertiaryRegistrationTransitionResultDto } from './dto/tertiary-registration-transition.dto';

function okType(method: 'addRegistration' | 'swapRegistration'): unknown {
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    TertiaryRegistrationSeatController.prototype[method],
  ) as Record<string, { type?: unknown }>;
  return responses['200']?.type;
}

describe('FR-009 add and swap document the 200 transition result', () => {
  it('FR-009 add and swap ApiOkResponse types are TertiaryRegistrationTransitionResultDto', () => {
    expect(okType('addRegistration')).toBe(
      TertiaryRegistrationTransitionResultDto,
    );
    expect(okType('swapRegistration')).toBe(
      TertiaryRegistrationTransitionResultDto,
    );
  });
});
