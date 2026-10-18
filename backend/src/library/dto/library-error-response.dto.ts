import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** The error body every BPA-LIBRARY refusal (4xx) answers with. */
export class LibraryErrorResponseDto {
  @ApiProperty({ type: Number, example: 409 })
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
}
