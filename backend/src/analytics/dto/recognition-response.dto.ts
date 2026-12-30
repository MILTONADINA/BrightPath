import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the recognition definition, award and audience routes
 * (INV-CONTRACT-023). Each class mirrors the exact object its service returns
 * (named on each class); the per-controller `*.response-shape.spec.ts` proves
 * the property sets match. No score, rank or leaderboard position is present.
 */

/** `RecognitionDefinitionsService.createDefinition`. */
export class RecognitionDefinitionCreatedView {
  @ApiProperty({ type: String, format: 'uuid' }) definitionId!: string;
  @ApiProperty({ type: 'integer' }) versionNo!: number;
}

/** `AwardRef` (RecognitionAwardsService.publishAward / correctAward). */
export class RecognitionAwardRefView {
  @ApiProperty({ type: String, format: 'uuid' }) awardId!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
}

/** One item of `RecognitionAudienceService.listStudentAwards`. */
export class RecognitionAudienceAwardView {
  @ApiProperty({ type: String, format: 'uuid' }) awardId!: string;
  @ApiProperty({ type: String, format: 'uuid' }) definitionId!: string;
  @ApiProperty({ type: String, nullable: true }) altText!: string | null;
  @ApiProperty({ type: 'integer' }) versionNo!: number;
  @ApiProperty({ type: Boolean }) corrected!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedesId!: string | null;
}

/** `RecognitionAudienceService.listStudentAwards` (scope-bound opaque cursor). */
export class RecognitionAudiencePageView {
  @ApiProperty({ type: [RecognitionAudienceAwardView] })
  items!: RecognitionAudienceAwardView[];
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}
