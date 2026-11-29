import { ApiProperty } from '@nestjs/swagger';
import { AlumniContributionInstantsDto } from './alumni-contribution-read.dto';

/**
 * INV-CONTRACT-023: bodies of the contribution routes that published no
 * schema, exactly as their helpers build them. None carries an amount, a tax
 * treatment or a receipt: money is only a finance settlement reference.
 */

/** correctInKindAcceptance: the family id plus the new acceptance version (replay is identical). */
export class AlumniContributionCorrectionResponseDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Family id' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  acceptance_id!: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  acceptance_version!: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Acceptance version this correction supersedes',
  })
  corrects_version!: number | null;

  @ApiProperty({ type: String, enum: ['CORRECTED'] })
  state!: 'CORRECTED';

  @ApiProperty({ type: String })
  custody_outcome!: string;
}

/** One listContributionFamilies item: lifecycle state and five separate instants. */
export class AlumniContributionFamilyIndexItemDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, description: 'finance, in_kind or engagement' })
  family!: string;

  @ApiProperty({ type: String })
  state!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  relationship_version_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  finance_settlement_id!: string | null;

  @ApiProperty({ type: AlumniContributionInstantsDto })
  instants!: AlumniContributionInstantsDto;
}

/** listContributionFamilies page (keyset by id). */
export class AlumniContributionFamilyIndexPageDto {
  @ApiProperty({ type: [AlumniContributionFamilyIndexItemDto] })
  items!: AlumniContributionFamilyIndexItemDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/** linkFinanceContribution: the finance family; the same alumnus re-linking replays it. */
export class AlumniContributionFinanceLinkResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, enum: ['finance'] })
  family!: 'finance';

  @ApiProperty({
    type: String,
    description:
      'RECEIVED_SETTLED when created; a replay reports the current state',
  })
  state!: string;
}

/** acceptServiceOffer: the acceptance id; the offer stays OFFERED. */
export class AlumniServiceContributionAcceptedResponseDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Acceptance id' })
  id!: string;

  @ApiProperty({ type: String, enum: ['ACCEPTED'] })
  state!: 'ACCEPTED';
}

/** completeServiceOffer: the completion-evidence id; only PERFORMED completes. */
export class AlumniServiceContributionCompletedResponseDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Completion evidence id',
  })
  id!: string;

  @ApiProperty({ type: String, enum: ['COMPLETED_EVIDENCED', 'SCHEDULED'] })
  state!: 'COMPLETED_EVIDENCED' | 'SCHEDULED';

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description:
      'Seconds since the scheduled time while incomplete; null when completed or replayed',
  })
  indeterminate_age_seconds!: number | null;
}

/** scheduleServiceOffer: the schedule id. */
export class AlumniServiceContributionScheduledResponseDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Schedule id' })
  id!: string;

  @ApiProperty({ type: String, enum: ['SCHEDULED'] })
  state!: 'SCHEDULED';
}
