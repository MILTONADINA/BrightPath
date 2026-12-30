import { ApiProperty } from '@nestjs/swagger';

export class AssessmentListPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty({ maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

/** The page GET /assessments answers, beside its `success` flag. */
export class AssessmentListPageDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    maxItems: 100,
  })
  data!: Record<string, unknown>[];

  @ApiProperty({ type: AssessmentListPageMetaDto })
  meta!: AssessmentListPageMetaDto;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
