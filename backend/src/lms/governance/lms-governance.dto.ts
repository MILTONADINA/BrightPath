import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const GOVERNANCE_FAMILIES = {
  lms_capability_profile: 'lms_capability_profile',
  lms_external_resource_registry: 'lms_external_resource_registry',
  lms_transfer_limits: 'lms_transfer_limits',
} as const;
export type GovernanceFamily = keyof typeof GOVERNANCE_FAMILIES;

class School {
  @ApiProperty({ format: 'uuid' }) @IsUUID() schoolId!: string;
}
export class GovernanceSourcesQuery extends School {
  @ApiPropertyOptional() @IsOptional() @IsUUID() after?: string;
}
export class GovernanceHistoryQuery extends School {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before?: number;
}
const actions = ['draft', 'publish', 'withdraw'] as const;
export class LmsGovernancePublishDto extends School {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intentId!: string;
  @ApiProperty() @IsInt() @Min(0) @Max(2147483646) baseVersion!: number;
  @ApiProperty({ format: 'uuid' }) @IsUUID() sourceId!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) sourceVersion!: number;
  @ApiProperty({ enum: [...actions] })
  @IsIn(actions)
  action!: (typeof actions)[number];
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!: string;
}
export class GovernanceChoice {
  @ApiProperty() id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() label!: string;
}
export class GovernanceChoices {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [GovernanceChoice], maxItems: 50 })
  items!: GovernanceChoice[];
  @ApiPropertyOptional() after?: string;
}
export class LmsGovernanceVersionDto {
  @ApiProperty() version!: number;
  @ApiProperty() sourceId!: string;
  @ApiProperty() sourceVersion!: number;
  @ApiProperty() label!: string;
  @ApiProperty() state!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() recordedAt!: string;
  @ApiProperty() ownDraft!: boolean;
}
export class LmsGovernanceHistoryPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [LmsGovernanceVersionDto], maxItems: 50 })
  items!: LmsGovernanceVersionDto[];
  @ApiPropertyOptional() before?: number;
}
