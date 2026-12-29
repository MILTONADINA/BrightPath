import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import {
  ConfiguredRosterQueryDto,
  PageMetaDto,
} from './attendance-configured-session.dto';
import { COMMIT_MARK_STATUSES } from './attendance-configured-commit.dto';

/** Query of the committed register read: the roster paging plus an opt-in version history. */
export class CommittedSessionQueryDto extends ConfiguredRosterQueryDto {
  @ApiPropertyOptional({
    default: false,
    description:
      'When true each mark also lists every version (1 = the commit mark, n = correction n)',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  include_history?: boolean;
}

/** One version of a learner's mark; versions are append-only. */
export class CommittedMarkHistoryEntryDto {
  @ApiProperty({ example: 1, minimum: 1 }) version_no!: number;

  @ApiProperty({ enum: COMMIT_MARK_STATUSES }) status!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'When this version was recorded (the commit time for version 1)',
  })
  recorded_at!: string;
}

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

  @ApiPropertyOptional({
    type: [CommittedMarkHistoryEntryDto],
    description:
      'Every version of this mark, oldest first; present only with include_history=true',
  })
  versions?: CommittedMarkHistoryEntryDto[];
}

export class CommittedMarkVersionPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) paging_mode!: 'LIVE_KEYSET';
  @ApiProperty({ type: [CommittedMarkVersionDto] })
  data!: CommittedMarkVersionDto[];

  @ApiProperty({ type: PageMetaDto }) meta!: PageMetaDto;
}

/** Who committed the register. No email, phone, national id or other field. */
export class CommittedActorDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The person the commit record stores',
  })
  person_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Their name in this tenant; null when this tenant holds no name for them or they have left it',
  })
  display_name!: string | null;
}

/** The committed aggregate of one configured session (BP-ATTENDANCE-CORRECT-001 base read). */
export class CommittedSessionViewDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ format: 'uuid' }) commit_id!: string;
  @ApiProperty({ format: 'uuid' }) session_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) effect_id!: string;
  @ApiProperty({ example: 1 }) base_roster_version!: number;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ example: 30 }) entry_count!: number;
  @ApiProperty({ enum: ['committed'] }) status!: 'committed';
  @ApiProperty({ format: 'date-time' }) committed_at!: string;
  @ApiProperty({ type: CommittedActorDto }) committed_by!: CommittedActorDto;

  @ApiProperty({ type: CommittedMarkVersionPageDto })
  marks!: CommittedMarkVersionPageDto;
}
