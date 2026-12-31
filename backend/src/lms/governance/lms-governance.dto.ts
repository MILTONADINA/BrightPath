import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { GovernanceFamily } from './lms-governance.contract';
import { historyPageDto } from '../lms-history-page';
import { LmsSchoolQueryDto } from '../lms-lifecycle.dto';

export const GOVERNANCE_FAMILIES: Record<GovernanceFamily, GovernanceFamily> = {
  lms_capability_profile: 'lms_capability_profile',
  lms_external_resource_registry: 'lms_external_resource_registry',
  lms_transfer_limits: 'lms_transfer_limits',
};
/** The capability profile is release-owned: a school has no route to publish it. */
export const PUBLISHABLE_GOVERNANCE_FAMILIES = {
  lms_external_resource_registry: 'lms_external_resource_registry',
  lms_transfer_limits: 'lms_transfer_limits',
} as const;

/** A retained source is referenced, never supplied as values by the caller. */
export class LmsGovernancePublishDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intentId!: string;

  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  baseVersion!: number;

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  sourceRef!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class LmsGovernanceVersionDto {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['published', 'withdrawn'] }) state!: string;
  @ApiProperty() profileVersion!: string;
  @ApiProperty() artifactRef!: string;
  @ApiProperty() effectiveFrom!: Date;
  @ApiProperty() effectiveTo!: Date;
  @ApiProperty({ type: Object }) values!: unknown;
}
export class LmsGovernanceHistoryPageDto extends historyPageDto(
  LmsGovernanceVersionDto,
) {}
