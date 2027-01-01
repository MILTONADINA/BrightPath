import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
  IsObject,
} from 'class-validator';
export const RULE_FAMILIES = {
  registration_policy: 'registration_policy',
  late_transition_policy: 'late_transition_policy',
} as const;
export type RuleFamily = keyof typeof RULE_FAMILIES;
export class RuleLimitDto {
  @ApiProperty()
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/)
  kind!: string;
  @ApiProperty() @IsInt() @Min(0) @Max(2147483647) limit!: number;
}
export class RuleQueryDto {
  @ApiProperty() @IsUUID() schoolId!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before?: number;
}
export class RuleTermsDto {
  @ApiPropertyOptional({ type: [RuleLimitDto], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => RuleLimitDto)
  limits?: RuleLimitDto[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(64)
  authority?: string;
  @ApiPropertyOptional({ type: [String], maxItems: 2 })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(2)
  @ArrayUnique()
  @IsIn(['drop', 'swap'], { each: true })
  transitionKinds?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(64)
  notation?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() noticeRequired?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() refundRequired?: boolean;
}
export class RuleActDto extends RuleTermsDto {
  @ApiProperty() @IsUUID() schoolId!: string;
  @ApiProperty() @IsUUID() intentId!: string;
  @ApiProperty() @IsInt() @Min(0) @Max(2147483646) baseVersion!: number;
  @ApiProperty({ enum: ['draft', 'publish'] })
  @IsIn(['draft', 'publish'])
  action!: 'draft' | 'publish';
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  effectiveFrom?: string;
}
export class RuleVersionDto extends RuleTermsDto {
  @ApiProperty() version!: number;
  @ApiProperty() action!: string;
  @ApiProperty() effectiveFrom!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() ownDraft!: boolean;
  @ApiProperty() recordedAt!: string;
}
export class RuleHistoryDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RuleVersionDto], maxItems: 50 })
  items!: RuleVersionDto[];
  @ApiPropertyOptional() before?: number;
}
