import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One failed field of a 400 validation refusal. */
export class LibraryValidationErrorDto {
  @ApiProperty({ type: String, example: 'total_copies' })
  field!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'class-validator constraint name to message',
  })
  constraints?: Record<string, string>;
}

/** The error body every BPA-LIBRARY refusal (4xx) answers with. */
export class LibraryErrorResponseDto {
  @ApiProperty({ type: 'integer', example: 409 })
  statusCode!: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message!: string | string[];

  @ApiPropertyOptional({ type: String })
  error?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Stable refusal code, e.g. LIBRARY.RESERVATION.STALE',
  })
  code?: string;

  @ApiPropertyOptional({
    type: () => [LibraryValidationErrorDto],
    description:
      'Per-field failures; present on 400 "Validation failed" (app-setup.ts ValidationPipe).',
  })
  errors?: LibraryValidationErrorDto[];
}
