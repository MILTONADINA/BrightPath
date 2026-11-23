import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from './attendance-configured-session.dto';
import { COMMIT_MARK_STATUSES } from './attendance-configured-commit.dto';

/** One committed learner mark with the version a correction names as its base. */
export class CommittedMarkVersionDto {
  @ApiProperty({ format: 'uuid' }) learner_id!: string;

  @ApiProperty({
    enum: COMMIT_MARK_STATUSES,
    description: 'The mark as committed; never rewritten by a correction',
  })
  committed_status!: string;

  @ApiProperty({
    enum: COMMIT_MARK_STATUSES,
    description:
      'Status of the latest accepted correction, else the committed mark',
  })
  current_status!: string;

  @ApiProperty({
    example: 1,
    minimum: 1,
    description:
      'Current version: 1 is the commit mark, n is correction n. Send it as base_version_no on POST /attendance/commits/{commit_id}/corrections.',
  })
  version_no!: number;
}

export class CommittedMarkVersionPageDto {
  @ApiProperty({ type: [CommittedMarkVersionDto] })
  data!: CommittedMarkVersionDto[];

  @ApiProperty({ type: PageMetaDto }) meta!: PageMetaDto;
}

/** The committed aggregate of one configured session (BP-ATTENDANCE-CORRECT-001 base read). */
export class CommittedSessionViewDto {
  @ApiProperty({ format: 'uuid' }) commit_id!: string;
  @ApiProperty({ format: 'uuid' }) session_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) effect_id!: string;
  @ApiProperty({ example: 1 }) base_roster_version!: number;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ example: 30 }) entry_count!: number;
  @ApiProperty({ enum: ['committed'] }) status!: 'committed';
  @ApiProperty({ format: 'date-time' }) committed_at!: string;

  @ApiProperty({ type: CommittedMarkVersionPageDto })
  marks!: CommittedMarkVersionPageDto;
}
