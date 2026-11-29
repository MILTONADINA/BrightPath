import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the activity record and publication commands
 * (INV-CONTRACT-023). Each class mirrors the exact object its service returns
 * (named on each class), on the first write and on an intent replay; the
 * per-controller `*.response-shape.spec.ts` proves the property sets match.
 */

/** `ActivitiesEventsService.scheduleEvent` / `changeEvent` and `replayEventVersion`. */
export class ActivityEventVersionViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) event_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) starts_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) ends_at!: string;
}

/** `ActivitiesMediaService.publish`: a replay reports the publication's current state. */
export class ActivityMediaPublicationViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) media_publication_id!: string;
  @ApiProperty({
    type: String,
    description: 'PUBLISHED, or the current state when the intent is replayed',
  })
  state!: string;
}

/** `ActivitiesRecognitionService.publish` and `replayRecognitionRecord`. */
export class ActivityRecognitionPublicationViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) recognition_id!: string;
  @ApiProperty({
    type: String,
    description: 'PUBLISHED, or the current state when the intent is replayed',
  })
  state!: string;
  @ApiProperty({ type: String, enum: ['label_only'] }) minimization!: string;
}

/** `ActivitiesMediaService.withdraw`: the publication moved to WITHDRAWN. */
export class ActivityMediaWithdrawalViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) media_publication_id!: string;
  @ApiProperty({ type: String, enum: ['WITHDRAWN'] }) state!: 'WITHDRAWN';
}

/** `ActivitiesRecognitionService.withdraw`, first write and same-intent replay. */
export class ActivityRecognitionWithdrawalViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) recognition_id!: string;
  @ApiProperty({ type: String, enum: ['WITHDRAWN'] }) state!: 'WITHDRAWN';
}

/** `ActivitiesResultsService.recordResult` and `replayResultRecord`. */
export class ActivityResultRecordViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) result_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, enum: ['WITHHELD'] }) recognition!: string;
}

/** `resultCorrectionView`: a correction's first write and its same-intent replay. */
export class ActivityResultCorrectionViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) result_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: 'integer' }) corrects_version!: number;
}

/**
 * The whole activity_participation_records row: `ActivitiesRecordsService.enrolLearner`
 * and `withdrawParticipationRecord` (its re-read, or the row on a same-intent replay).
 */
export class ActivityParticipationRecordDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) activity_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String }) period_id!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid' }) consent_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' }) custody_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  consent_checked_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  custody_checked_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  eligibility_checked_at!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: string | null;
  @ApiProperty({ type: String, nullable: true })
  withdraw_intent_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}
