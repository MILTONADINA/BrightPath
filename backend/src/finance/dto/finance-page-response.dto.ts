import { ApiProperty } from '@nestjs/swagger';

/** Continuation metadata shared by bounded finance lists (INV-TRUTH-022). */
export class FinancePageMetaDto {
  @ApiProperty({
    type: 'integer',
    description: 'Population count, not page size',
  })
  total!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class MessageTemplatePageResponseDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
  })
  data!: Record<string, unknown>[];

  @ApiProperty({ type: FinancePageMetaDto })
  meta!: FinancePageMetaDto;
}

export class RequisitionPageResponseDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
  })
  data!: Record<string, unknown>[];

  @ApiProperty({ type: FinancePageMetaDto })
  meta!: FinancePageMetaDto;
}
