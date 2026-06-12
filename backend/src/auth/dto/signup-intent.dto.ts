import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

/** Body for POST /auth/signup-intents/send-resume — re-send the resume link. */
export class SendResumeSignupDto {
  @ApiProperty({ description: 'Email of the pending signup intent' })
  @IsEmail()
  email!: string;
}

// FindSignupIntentQueryDto was removed with the public lookup-by-email route:
// returning an intent (resume token included) for any supplied email was an
// onboarding-hijack + enumeration vector (PR #161 review, P1).
