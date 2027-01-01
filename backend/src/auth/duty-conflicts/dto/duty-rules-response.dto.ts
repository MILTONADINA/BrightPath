import { ApiProperty } from '@nestjs/swagger';
import { DutyPairDto } from './duty-rules.dto';

/**
 * Exactly what the duty-rule routes answer (feature 53 FR-006). The stored
 * request digest, intent id and scope columns are not listed, so they never
 * leave the server.
 */
export class DutyRuleDraftResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  base_version!: number;

  @ApiProperty({ type: [DutyPairDto] })
  pairs!: DutyPairDto[];

  @ApiProperty()
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  drafted_by!: string;

  @ApiProperty({ format: 'date-time' })
  drafted_at!: Date;

  @ApiProperty({ required: false })
  replayed?: boolean;
}

export class DutyRuleApprovalResponseDto {
  @ApiProperty({ format: 'uuid' })
  draft_id!: string;

  @ApiProperty({ format: 'uuid' })
  approved_by!: string;

  @ApiProperty({ format: 'date-time' })
  approved_at!: Date;

  @ApiProperty({ required: false })
  replayed?: boolean;
}

export class DutyRulePublicationResponseDto {
  @ApiProperty({ format: 'uuid' })
  draft_id!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty({ format: 'uuid' })
  published_by!: string;

  @ApiProperty({ format: 'date-time' })
  published_at!: Date;

  @ApiProperty({ format: 'date-time' })
  effective_from!: Date;

  @ApiProperty({ required: false })
  replayed?: boolean;
}

export class DutyRuleDraftItemDto extends DutyRuleDraftResponseDto {
  @ApiProperty({ type: () => DutyRuleApprovalResponseDto, nullable: true })
  approval!: DutyRuleApprovalResponseDto | null;

  @ApiProperty({ type: () => DutyRulePublicationResponseDto, nullable: true })
  publication!: DutyRulePublicationResponseDto | null;
}

export class DutyChoiceDto {
  @ApiProperty({ description: 'The duty (operation id) a pair names' })
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty()
  group!: string;
}

export class DutyRuleDraftPageDto {
  @ApiProperty({
    type: () => [DutyChoiceDto],
    description: 'Every duty a school can grant by name, for the picker',
  })
  duties!: DutyChoiceDto[];

  @ApiProperty({
    type: () => [DutyChoiceDto],
    description: 'Display only: labels for retired duties in prior versions',
  })
  historical_duties!: DutyChoiceDto[];

  @ApiProperty({ description: 'The newest published version of this scope' })
  current_version!: number;

  @ApiProperty({ type: () => [DutyRuleDraftItemDto] })
  items!: DutyRuleDraftItemDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
