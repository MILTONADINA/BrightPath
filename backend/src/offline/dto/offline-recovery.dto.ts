import {
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { OFFLINE_RECOVERY_NONE_PORTION_SCHEMA } from '../offline-recovery-openapi-schemas';

/** Query for the operator profile-admission read (max 100 per page). */
export class OfflineRecoveryAdmissionQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor returned as next_cursor by the previous page',
  })
  @IsOptional()
  @Matches(/^[0-9]{1,6}$/)
  cursor?: string;
}

/** FR-006 offline-recovery boundary statement for the caller's profile. */
export class OfflineRecoveryBoundaryDto {
  @ApiProperty({ example: 'FIRST_SCHOOL_PORTAL_V1' })
  profile_id!: string;

  @ApiProperty()
  profile_generation!: number;

  @ApiProperty({
    description:
      "'none' when the profile has no offline-capable portion, otherwise the admitted operation classes",
    oneOf: [
      { $ref: getSchemaPath(OFFLINE_RECOVERY_NONE_PORTION_SCHEMA) },
      { type: 'array', items: { type: 'string' } },
    ],
  })
  offline_capable_portion!: 'none' | string[];

  @ApiProperty({ enum: ['none', 'server_acknowledged_only'] })
  recovery_point!: 'none' | 'server_acknowledged_only';

  @ApiProperty({ enum: ['BPB-API-SYNC'] })
  attention_states_owner!: 'BPB-API-SYNC';

  @ApiProperty({ type: [String] })
  evidence_cohort_ids!: string[];
}

/** One admitted tuple as shown in the operator read view (no personal data). */
export class OfflineRecoveryAdmissionTupleDto {
  @ApiProperty()
  profile_id!: string;

  @ApiProperty()
  country_code!: string;

  @ApiProperty()
  institution_type!: string;

  @ApiProperty()
  catalogue_operation_id!: string;

  @ApiProperty()
  evidence_cohort_id!: string;

  @ApiProperty()
  effective_from!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  effective_to!: string | null;

  @ApiProperty()
  profile_generation!: number;

  @ApiProperty({ description: 'True when the evidence cohort is superseded' })
  stale!: boolean;
}

export class OfflineRecoveryAdmissionPageDto {
  @ApiProperty({ type: [OfflineRecoveryAdmissionTupleDto] })
  data!: OfflineRecoveryAdmissionTupleDto[];

  @ApiPropertyOptional({ nullable: true, type: String })
  next_cursor!: string | null;
}
