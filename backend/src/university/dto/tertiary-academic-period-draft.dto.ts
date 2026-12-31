import { ApiProperty } from '@nestjs/swagger';

export class AcademicPeriodDraftView {
  @ApiProperty() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() period_key!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  payload!: Record<string, unknown>;
  @ApiProperty({ format: 'uuid' }) author_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AcademicPeriodDraftListView {
  @ApiProperty({ type: [AcademicPeriodDraftView], maxItems: 100 })
  items!: AcademicPeriodDraftView[];
  @ApiProperty({ enum: ['STATIC_BOUNDED'] }) pagination!: 'STATIC_BOUNDED';
}
