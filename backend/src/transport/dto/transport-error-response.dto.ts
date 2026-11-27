import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** The `error` member of the global error envelope (HttpExceptionFilter). */
export class TransportErrorBodyDto {
  @ApiProperty({
    example: 'TRANSPORT.INTENT.CONFLICT',
    description:
      'Machine-readable discriminator, e.g. TRANSPORT.INTENT.CONFLICT or a TRANSPORT.* refusal code. A body that fails DTO validation is VALIDATION.FAILED; a malformed path id (ParseUUIDPipe) is BAD_REQUEST.',
  })
  code!: string;

  @ApiProperty({ description: 'Human-readable text; carries no detail' })
  message!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
    description:
      'Validation messages keyed by source (validation or fields), present on a DTO-validation 400',
  })
  errors?: Record<string, string[]>;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description:
      'Structured detail a domain refusal attaches (for example the open custody events); absent otherwise',
  })
  details?: Record<string, unknown>;
}

export class TransportErrorMetaDto {
  @ApiProperty({ format: 'date-time' }) timestamp!: string;
  @ApiProperty() path!: string;
  @ApiProperty() method!: string;
}

/** Every 4xx/5xx the transport endpoints answer, as the global filter shapes it. */
export class TransportErrorResponseDto {
  @ApiProperty({ enum: [false] }) success!: boolean;
  @ApiProperty({
    nullable: true,
    enum: [null],
    description: 'Always null on an error response',
  })
  data!: null;
  @ApiProperty({ type: () => TransportErrorBodyDto })
  error!: TransportErrorBodyDto;
  @ApiProperty({ type: () => TransportErrorMetaDto })
  meta!: TransportErrorMetaDto;
}
