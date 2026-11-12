import { ApiProperty } from '@nestjs/swagger';

/**
 * Feature 53 FR-001 / FR-006: email-verification responses. `error` is a
 * stable machine code (for example `invalid_challenge`, `rate_limited`).
 */
export class ApiDtoErrorsGenerateVerificationResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ format: 'uuid', description: 'Opaque challenge handle' })
  challengeId!: string;

  @ApiProperty({
    required: false,
    description: 'Echoed ONLY in an explicit test runtime; never in production',
  })
  code?: string;

  @ApiProperty({ required: false })
  error?: string;

  @ApiProperty({ required: false })
  message?: string;
}

export class ApiDtoErrorsResendVerificationResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ required: false, format: 'uuid' })
  challengeId?: string;

  @ApiProperty({
    required: false,
    description: 'Echoed ONLY in an explicit test runtime; never in production',
  })
  code?: string;

  @ApiProperty({ required: false })
  error?: string;

  @ApiProperty({ required: false })
  message?: string;

  @ApiProperty({ required: false, type: 'integer', minimum: 0 })
  retry_after_seconds?: number;
}

export class ApiDtoErrorsVerifyVerificationResponseDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ required: false })
  error?: string;

  @ApiProperty({ required: false })
  message?: string;

  @ApiProperty({ required: false, type: 'integer', minimum: 0 })
  attempts_remaining?: number;
}
