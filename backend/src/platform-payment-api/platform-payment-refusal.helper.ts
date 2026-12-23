import { HttpException, HttpStatus } from '@nestjs/common';
import { PlatformPaymentError } from '../platform-payments/platform-payment-helper';

const STATUS: Readonly<Record<string, HttpStatus>> = {
  PROVIDER_NOT_CONFIGURED: HttpStatus.SERVICE_UNAVAILABLE,
  PROVIDER_OUTCOME_UNKNOWN: HttpStatus.SERVICE_UNAVAILABLE,
  PROVIDER_REQUEST_NOT_SENT: HttpStatus.SERVICE_UNAVAILABLE,
  PLATFORM_PAYMENT_CALLBACK_RETRY: HttpStatus.SERVICE_UNAVAILABLE,
  PLATFORM_PAYMENT_NOT_FOUND: HttpStatus.NOT_FOUND,
  PLATFORM_PAYMENT_PHONE_INVALID: HttpStatus.BAD_REQUEST,
  PROVIDER_AMOUNT_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  PROVIDER_REQUEST_REJECTED: HttpStatus.UNPROCESSABLE_ENTITY,
  WHOLE_KES_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  PLATFORM_PAYMENT_INVALID_QUOTE: HttpStatus.UNPROCESSABLE_ENTITY,
};

/** A stable code and no provider detail. Every unlisted refusal is a conflict. */
export function platformPaymentRefusal(code: string): HttpException {
  return new HttpException(
    { code, message: 'The platform payment request was refused.' },
    STATUS[code] ?? HttpStatus.CONFLICT,
  );
}

/** ONLY for a refusal raised before anything was written or sent. */
export function refusedBeforeWrite(code: string): HttpException {
  return Object.assign(platformPaymentRefusal(code), {
    provenNoEffect: true as const,
  });
}

/** Past the first write the outcome is never claimed to be effect-free. */
export async function mappingRefusals<T>(step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (error) {
    if (error instanceof PlatformPaymentError)
      throw platformPaymentRefusal(error.code);
    throw error;
  }
}
