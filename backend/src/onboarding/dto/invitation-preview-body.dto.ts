import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

/**
 * POST /onboarding/invitation/preview (O-96-3): the token travels in the body
 * (read by the portal from the URL fragment), never in a path or query, so it
 * cannot reach access logs, history or Referer.
 */
export class Feature96InvitationPreviewDto {
  @ApiProperty({ description: 'Invitation token from the e-mailed link' })
  @IsString()
  @MinLength(32)
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9_-]+$/)
  token!: string;
}

/** One shape for every answer; invalid causes are indistinguishable. */
export class Feature96InvitationPreviewResponseDto {
  @ApiProperty() valid!: boolean;

  @ApiPropertyOptional({ description: 'Present only when valid is false' })
  code?: string;

  @ApiPropertyOptional({ description: 'Role label of the intended grant' })
  role?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'School name, if the grant is school-bound',
  })
  school_name?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Masked invitee address, e.g. j***@example.org',
  })
  masked_email?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  expires_at?: Date;
}
