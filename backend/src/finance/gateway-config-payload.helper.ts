import { BadRequestException } from '@nestjs/common';
import {
  ConfigurePaymentGatewayDto,
  GATEWAY_CREDENTIAL_FIELDS,
} from './dto/configure-payment-gateway.dto';

/**
 * `configureGateway()` re-encrypts whatever it is handed OVER the row's stored
 * `config_encrypted` with no merge, and the gateway list derives
 * `is_configured` from ciphertext length — so the ciphertext of `{}` still
 * reads as configured. An empty (or flag-only) body therefore destroyed a
 * tenant's live gateway credentials and reported success.
 *
 * Fail closed at the boundary: a configure call MUST carry at least one
 * credential field. We do not invent the missing fields and we do not silently
 * no-op — the caller is told the body was empty.
 *
 * Residual, and NOT fixable from here: a body carrying SOME credential fields
 * still replaces the whole blob, so the omitted ones are lost. The
 * preserve-on-empty merge (`mergeGatewaySecrets`) that the validated sibling
 * `upsert()` path already performs has to be applied inside
 * `finance-gateway-settings.service.ts#configureGateway`.
 */
export function assertConfigurableGatewayPayload(
  dto: ConfigurePaymentGatewayDto,
): Record<string, unknown> {
  const config: Record<string, unknown> = Object.fromEntries(
    Object.entries(dto ?? {}).filter(([, value]) => value !== undefined),
  );
  const hasCredential = GATEWAY_CREDENTIAL_FIELDS.some(
    (field) => config[field] !== undefined,
  );
  if (!hasCredential) {
    throw new BadRequestException(
      'Gateway configuration must include at least one credential field; an empty configuration would erase the stored credentials.',
    );
  }
  return config;
}
