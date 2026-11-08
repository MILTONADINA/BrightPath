import { HttpException, HttpStatus } from '@nestjs/common';

export const CONTACT_FORM_PAUSED_CODE = 'CONTACT_FORM_PAUSED';

/**
 * LB-08 interim (OWNER-LEGAL-001, Option A; BP-LEAD-CAPTURE-001 stays disabled).
 * The public contact form is paused until counsel sets lead purpose and
 * retention. Every submission is refused with this stable typed error; nothing
 * is persisted and no email is sent. Callers are pointed to the public email
 * address on the contact page.
 */
export function contactFormPausedError(): HttpException {
  return new HttpException(
    {
      statusCode: HttpStatus.GONE,
      error: 'Gone',
      code: CONTACT_FORM_PAUSED_CODE,
      message:
        'The contact form is paused. Please email the address shown on the contact page.',
    },
    HttpStatus.GONE,
  );
}
