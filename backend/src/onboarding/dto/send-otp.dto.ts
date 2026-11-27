import { IsString, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// Accept either an email address or a phone number (digits, optional leading +,
// 7-15 digits per E.164). Bounds the input so arbitrary strings can't flood the
// verification_codes table or be used for injection.
// The domain's first character is any non-space, non-`@` character and
// `[^\s@.]*` stops at the first dot after it, so the email branch accepts what
// `[^\s@]+@[^\s@]+\.[^\s@]+` accepts without its quadratic backtracking on
// a long dotted value (SEC-F21 sibling, CWE-1333). @Matches runs even when
// @MaxLength already failed, so the bound alone does not protect it.
export const EMAIL_OR_PHONE =
  /^(?:[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+|\+?[0-9]{7,15})$/;

// Swagger otherwise exposed misc guardian parent_id/method fields on this
// onboarding endpoint and omitted its required identifier.
export class OnboardingSendOtpDto {
  @ApiProperty({ description: 'Phone number or email to send OTP to' })
  @IsString()
  @MaxLength(254)
  @Matches(EMAIL_OR_PHONE, {
    message: 'identifier must be a valid email address or phone number',
  })
  identifier!: string;
}
