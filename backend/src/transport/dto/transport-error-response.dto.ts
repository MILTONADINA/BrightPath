import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** The `error` member of the global error envelope (HttpExceptionFilter). */
export class TransportErrorBodyDto {
  @ApiProperty({
    example: 'TRANSPORT.INTENT.CONFLICT',
    description:
      'Machine-readable discriminator, e.g. TRANSPORT.INTENT.CONFLICT or a TRANSPORT.* refusal code; VALIDATION.FAILED for a 400',
  })
  code!: string;

  @ApiProperty({ description: 'Human-readable text; carries no detail' })
  message!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Per-field validation errors, present on a 400',
  })
  errors?: Record<string, unknown>;
}

export class TransportErrorMetaDto {
  @ApiProperty({ format: 'date-time' }) timestamp!: string;
  @ApiProperty() path!: string;
  @ApiProperty() method!: string;
}

/** Every 4xx/5xx the transport endpoints answer, as the global filter shapes it. */
export class TransportErrorResponseDto {
  @ApiProperty({ enum: [false] }) success!: boolean;
  @ApiProperty({ type: String, nullable: true, example: null })
  data!: null;
  @ApiProperty({ type: () => TransportErrorBodyDto })
  error!: TransportErrorBodyDto;
  @ApiProperty({ type: () => TransportErrorMetaDto })
  meta!: TransportErrorMetaDto;
}
