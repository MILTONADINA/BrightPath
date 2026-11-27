import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-014 / BR-05 response documentation for GET /grades/transcript/:studentId.
 * The legacy on-the-fly projection is labelled unofficial / interim and never
 * carries a seal or issuance reference (see grades-transcript-unofficial-label.helper.ts).
 */
export class Feature90UnofficialTranscriptOmissionsDto {
  @ApiProperty({
    enum: [false],
    description: 'Omitted results are not enumerated',
  })
  enumerated!: false;

  @ApiProperty({ description: 'Statement of what the projection omits' })
  statement!: string;
}

export class Feature90UnofficialTranscriptLabelsDto {
  @ApiProperty({ enum: ['interim'] })
  scope!: 'interim';

  @ApiProperty({ enum: ['unofficial'] })
  authenticity!: 'unofficial';

  @ApiProperty({
    format: 'date-time',
    description:
      'Exact instant the source set was read; later results are not shown',
  })
  as_of!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: [null],
    description: 'Always null: no issuance',
  })
  issuance_reference!: null;

  @ApiProperty({
    type: String,
    nullable: true,
    enum: [null],
    description: 'Always null: no seal',
  })
  seal!: null;

  @ApiProperty({ enum: ['verified_or_released_results_only'] })
  inclusion_rule!: 'verified_or_released_results_only';

  @ApiProperty({ type: Feature90UnofficialTranscriptOmissionsDto })
  omissions!: Feature90UnofficialTranscriptOmissionsDto;

  @ApiProperty({
    enum: ['signed_issuance'],
    description: 'Where an official transcript comes from',
  })
  official_route!: 'signed_issuance';
}

export class Feature90UnofficialTranscriptResponseDto {
  @ApiProperty({ type: Object, description: 'Student identity summary' })
  student!: Record<string, unknown>;

  @ApiProperty({ format: 'date-time', description: 'Equals labels.as_of' })
  generatedAt!: string;

  @ApiProperty({ type: [Object], description: 'Per-term grade history' })
  history!: Array<Record<string, unknown>>;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Weighted cumulative average percentage',
  })
  cumulativeAverage!: number | null;

  @ApiProperty({ type: Feature90UnofficialTranscriptLabelsDto })
  labels!: Feature90UnofficialTranscriptLabelsDto;
}
