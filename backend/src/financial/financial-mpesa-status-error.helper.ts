import { ServiceUnavailableException } from '@nestjs/common';

/** Stable public failure for a provider status that could not be observed. */
export function mpesaStatusUnavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: 'MPESA_STATUS_UNAVAILABLE',
    message:
      'M-Pesa status could not be confirmed. No payment state was changed; please try again.',
  });
}
