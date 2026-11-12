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
  @ApiProperty({
    description:
      'Machine-readable failure code: a VALIDATION.* code (400; for example ' +
      'VALIDATION.FIELD_INVALID or VALIDATION.FIELD.UNKNOWN), ' +
      'TOO_MANY_REQUESTS (429), INTERNAL_SERVER_ERROR (500) or ' +
      'SERVICE_UNAVAILABLE (503)',
  })
  code!: string;

  @ApiProperty({
    description: 'Human-readable failure message; Validation failed for a 400',
  })
  message!: string;

  @ApiProperty({
    description:
      'Correlation id of the request (also the X-Request-Id response header); quote it when reporting a failure',
  })
  request_id!: string;

  @ApiPropertyOptional({
    type: Object,
    description:
      'Present on a 400 only: per-field validation failures with safe field ' +
      'paths, constraint names and value-free messages, never the rejected values. Absent on 429, ' +
      '500 and 503.',
    example: {
      fields: [
        {
          path: 'platform',
          code: 'VALIDATION.FIELD_INVALID',
          constraint: 'isIn',
          message: `platform must be one of the following values: ${APP_VERSION_PLATFORMS.join(', ')}`,
        },
      ],
    },
  })
  details?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: Object,
    description:
      'Legacy structured validation failures emitted by handlers that throw a ' +
      'BadRequestException with an errors array. Absent for DTO validation.',
  })
  errors?: Record<string, unknown>;

  // Feature 25 (BP-ERROR-CONTRACT-001): registry binding added beside the
  // existing members by HttpExceptionFilter on every failure.
  @ApiProperty({ example: 'error.validation.failed' })
  message_key!: string;

  @ApiProperty({ description: 'Support lookup id; equals X-Request-Id' })
  correlation_id!: string;

  @ApiProperty({ example: 1 })
  envelope_version!: number;

  @ApiProperty()
  retryable!: boolean;

  @ApiProperty({ example: 'after_user_action' })
  retryability!: string;

  @ApiProperty({ example: 'none' })
  reconciliation!: string;

  @ApiProperty({ example: 'show_field_errors' })
  client_transition!: string;

  // Feature 40 FR-009/FR-010: typed user-facing key + safe next action.
  @ApiProperty({ example: 'errors.validation.failed' })
  user_key!: string;

  @ApiProperty({ example: 'CORRECT_FIELDS' })
  next_action!: string;
  // `details` (registry-allowlisted safe details) is declared once above.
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
 * Failure envelope for GET /app/version-check (400, 429, 500, 503). `code`
 * differs per status; only the `errors` example illustrates a 400.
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
