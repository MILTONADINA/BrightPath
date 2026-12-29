import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { LB08_DIRECTORY_MIN_COHORT_FLOOR } from '../../common/graph-alumni-directory-mentorship-policy-helper';

export class PolicyEvidenceDto {
  @ApiProperty({ description: 'Replay key; the same request applies once' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  intentId!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  evidenceRef!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  provenance!: string;
}

export class PolicyDecisionDto extends PolicyEvidenceDto {
  @ApiProperty({ minimum: 0, description: 'Latest version seen (0: none)' })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expectedVersion!: number;
}

export class DisclosureDraftDto extends PolicyEvidenceDto {
  @ApiProperty({ minimum: LB08_DIRECTORY_MIN_COHORT_FLOOR })
  @IsInt()
  @Min(LB08_DIRECTORY_MIN_COHORT_FLOOR)
  @Max(2_147_483_647)
  minCohort!: number;

  @ApiProperty({ enum: ['DENY'] })
  @IsIn(['DENY'])
  mode!: 'DENY';

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  effectiveFrom!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  @ValidateIf((_, value) => value !== null)
  @IsISO8601()
  effectiveUntil!: string | null;
}

export class PolicyListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class PolicyReceiptDto {
  @ApiProperty() id!: string;
  @ApiProperty() operation!: string;
  @ApiProperty() version!: number;
  @ApiProperty() actorId!: string;
  @ApiProperty() subjectId!: string;
  @ApiProperty({ nullable: true, type: String }) targetId!: string | null;
  @ApiProperty({ type: Object }) values!: object;
  @ApiProperty() reason!: string;
  @ApiProperty() evidenceRef!: string;
  @ApiProperty() provenance!: string;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}

export class PolicyWriteResultDto {
  @ApiProperty() replayed!: boolean;
  @ApiProperty({ type: PolicyReceiptDto }) receipt!: PolicyReceiptDto;
}

export class PolicyReceiptPageDto {
  @ApiProperty({ type: [PolicyReceiptDto] }) data!: PolicyReceiptDto[];
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
