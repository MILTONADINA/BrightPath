import type * as express from 'express';
import { providerCallbackRawParser } from '../../common/provider-callback-raw-parser.helper';

/** The route prefix whose body is kept as the exact wire bytes. */
export const COMM_PROVIDER_CALLBACK_PATH =
  '/api/v1/internal/communication/provider-callback';

/** Payload bound for one provider status envelope. */
export const COMM_PROVIDER_CALLBACK_MAX_BODY = '64kb';

/**
 * features/feature-55 FR-002: the communication status callback uses the shared
 * signed-provider-callback raw parser (inflate:false, uniform parser-failure
 * refusal; see common/provider-callback-raw-parser.helper.ts).
 */
export function commProviderCallbackRawParser(): express.RequestHandler {
  return providerCallbackRawParser(COMM_PROVIDER_CALLBACK_MAX_BODY);
}
