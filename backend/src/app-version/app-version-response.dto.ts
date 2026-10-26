import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { APP_VERSION_PLATFORMS } from './app-version.helpers';

// ---------------------------------------------------------------------------
// Response DTO (also used as Swagger schema)
// ---------------------------------------------------------------------------

export class VersionCheckResponseDto {
  /** Latest released version for this platform */
  @ApiProperty({ example: '1.4.0' })
  currentVersion!: string;

  /** Lowest version still allowed to connect — older clients must update */
  @ApiProperty({ example: '1.2.0' })
  minimumVersion!: string;

  /** Store / download URL for the update */
  @ApiProperty({ format: 'uri' })
  updateUrl!: string;

  /**
   * Convenience flag — true when the client's supplied `currentVersion` is
   * below `minimumVersion`.  Computed server-side so the client doesn't need
   * to re-implement semver comparison.
   */
  @ApiProperty({ type: Boolean })
  isForceUpdate!: boolean;
}

/** `error` member of the standard failure envelope (HttpExceptionFilter). */
export class VersionCheckErrorDetailDto {
  @ApiProperty({ example: 'VALIDATION.FAILED' })
  code!: string;

  @ApiProperty({ example: 'Validation failed' })
  message!: string;

  @ApiPropertyOptional({
    type: Object,
    description:
      'Per-field validation failures, e.g. { fields: [{ field, constraints }] }',
    example: {
      fields: [
        {
          field: 'platform',
          constraints: {
            isIn: `platform must be one of the following values: ${APP_VERSION_PLATFORMS.join(', ')}`,
          },
        },
      ],
    },
  })
  errors?: Record<string, unknown>;
}

/** `meta` member of the standard failure envelope (HttpExceptionFilter). */
export class VersionCheckErrorMetaDto {
  @ApiProperty({ format: 'date-time' })
  timestamp!: string;

  @ApiProperty({ example: '/api/v1/app/version-check' })
  path!: string;

  @ApiProperty({ example: 'GET' })
  method!: string;
}

/**
 * Failure envelope for GET /app/version-check (400, 429, 500, 503). The
 * `code`/`message`/`errors` examples illustrate the 400 validation failure.
 */
export class VersionCheckErrorResponseDto {
  @ApiProperty({ example: false })
  success!: boolean;

  @ApiProperty({ nullable: true, type: Object, example: null })
  data!: null;

  @ApiProperty({ type: VersionCheckErrorDetailDto })
  error!: VersionCheckErrorDetailDto;

  @ApiProperty({ type: VersionCheckErrorMetaDto })
  meta!: VersionCheckErrorMetaDto;
}
