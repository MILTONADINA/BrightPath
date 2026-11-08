import 'reflect-metadata';
import { LogsController } from './logs.controller';

// Metadata key used by @nestjs/swagger for @ApiResponse (`swagger/apiResponse`).
const API_RESPONSE_METADATA = 'swagger/apiResponse';

// Swagger contract for POST /logs/errors: the body is validated by LogErrorDto
// (400) and the handler is @Throttle-limited (429); both must be documented.
describe('POST /logs/errors Swagger responses', () => {
  const responses: Record<string, unknown> =
    Reflect.getMetadata(
      API_RESPONSE_METADATA,
      LogsController.prototype.logError,
    ) ?? {};

  it.each(['201', '400', '429'])('documents a %s response', (status) => {
    expect(Object.keys(responses)).toContain(status);
  });
});
