import { HttpException, HttpStatus } from '@nestjs/common';

export const CONTACT_FORM_PAUSED_CODE = 'CONTACT_FORM_PAUSED';

/**
 * LB-08 interim (OWNER-LEGAL-001, Option A; BP-LEAD-CAPTURE-001 stays disabled).
 * The public contact form is paused until counsel sets lead purpose and
 * retention. Every submission is refused with this stable typed error; nothing
 * is persisted and no email is sent. Callers are pointed to the public email
 * address on the contact page. The status is 503 (FR-017, features/feature-04-admissions.md):
 * the form is unavailable while paused, not permanently gone.
 */
export function contactFormPausedError(): HttpException {
  return new HttpException(
    {
      statusCode: HttpStatus.SERVICE_UNAVAILABLE,
      error: 'Service Unavailable',
      code: CONTACT_FORM_PAUSED_CODE,
      message:
        'The contact form is paused. Please email the address shown on the contact page.',
    },
    HttpStatus.SERVICE_UNAVAILABLE,
  );
}
