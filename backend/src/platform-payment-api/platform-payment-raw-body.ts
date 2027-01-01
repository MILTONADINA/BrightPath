import type { INestApplication } from '@nestjs/common';
import { providerCallbackRawParser } from '../common/provider-callback-raw-parser.helper';

/** The platform callbacks are verified over their exact raw bytes. */
export function mountPlatformPaymentRawBody(app: INestApplication): void {
  app.use(
    '/api/v1/platform-payments/callbacks',
    providerCallbackRawParser('64kb'),
  );
}
