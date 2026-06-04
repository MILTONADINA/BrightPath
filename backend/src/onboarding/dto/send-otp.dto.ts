import { IsString, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// Accept either an email address or a phone number (digits, optional leading +,
// 7-15 digits per E.164). Bounds the input so arbitrary strings can't flood the
// verification_codes table or be used for injection.
const EMAIL_OR_PHONE =
  /^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[0-9]{7,15})$/;

export class SendOtpDto {
  @ApiProperty({ description: 'Phone number or email to send OTP to' })
  @IsString()
  @MaxLength(254)
  @Matches(EMAIL_OR_PHONE, {
    message: 'identifier must be a valid email address or phone number',
  })
  identifier!: string;
}
