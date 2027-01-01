import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

/** Feature 60 FR-025: publish another person's draft as it was read. */
export class PublishConductPolicyDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  draft_id!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 2147483647,
    description: 'The version the person read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class ConductPolicyDraftListQueryDto extends ConductSafetyAssignmentListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class ConductPolicyDraftReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
}

export class ConductPolicyDraftRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ minimum: 1 }) version!: number;
  @ApiProperty({ type: String }) jurisdiction!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_until!: Date | null;
  @ApiProperty({ type: 'integer', nullable: true })
  appeal_window_days!: number | null;
  @ApiProperty({ type: String, nullable: true }) proof_standard!: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  aggregate_min_cell_size!: number | null;
  @ApiProperty({ type: [String] }) allowed_outcome_types!: string[];
  @ApiProperty({ type: String, format: 'date-time' }) drafted_at!: Date;
  @ApiProperty({
    description: 'True only for the newest draft, unpublished and not your own',
  })
  may_publish!: boolean;
  @ApiProperty() published!: boolean;
}

export class ConductPolicyDraftPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConductPolicyDraftRowDto] })
  data!: ConductPolicyDraftRowDto[];
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}
