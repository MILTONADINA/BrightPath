import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';

/** Body for POST /auth/signup-intents/send-resume — re-send the resume link. */
export class SendResumeSignupDto {
  @ApiProperty({ description: 'Email of the pending signup intent' })
  @IsEmail()
  email!: string;
}

/** Query for GET /auth/signup-intents — look up a pending intent by email. */
export class FindSignupIntentQueryDto {
  @ApiProperty({ description: 'Email to look up' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    description: 'Optional status filter',
    enum: ['pending', 'confirmed', 'expired'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['pending', 'confirmed', 'expired'])
  status?: string;
}
