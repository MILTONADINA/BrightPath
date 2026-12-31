import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDate,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { POLICY_FAMILIES } from '../registration-policies/policy-contract';

export class RegistrationPolicyParamsDto {
  @ApiProperty({ enum: POLICY_FAMILIES })
  @IsIn(POLICY_FAMILIES)
  family!: (typeof POLICY_FAMILIES)[number];
}
export class RegistrationPolicyVersionParamsDto extends RegistrationPolicyParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class RegistrationPolicyQueryDto {
  @ApiPropertyOptional({ maxLength: 64, default: '' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  programme_key?: string;
}
export class RegistrationPolicyDraftListQueryDto extends RegistrationPolicyQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  cursor?: number;
}
export class RegistrationProgrammeKeyQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  cursor?: string;
}
class RegistrationPolicyRecordDto extends RegistrationPolicyQueryDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  base_id?: string | null;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) intent_id!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [String], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(128, { each: true })
  evidence!: string[];
}
export class RegistrationPolicyDecisionDto extends RegistrationPolicyRecordDto {
  @ApiProperty() @IsUUID() draft_id!: string;
}
export class RegistrationPolicyDraftDto extends RegistrationPolicyRecordDto {
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  effective_to!: Date;
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  values!: Prisma.InputJsonObject;
}

export class RegistrationPolicyViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() family!: string;
  @ApiProperty() version!: number;
  @ApiProperty() state!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) values!: object;
}
export class RegistrationPolicyDraftViewDto extends RegistrationPolicyViewDto {
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty({ format: 'date-time' }) effective_to!: string;
  @ApiProperty() drafted_by_you!: boolean;
}
export class RegistrationPolicyDraftPageDto {
  @ApiProperty({ type: [RegistrationPolicyDraftViewDto] })
  data!: RegistrationPolicyDraftViewDto[];
  @ApiProperty({ type: String, nullable: true }) head_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) head_state!: string | null;
  @ApiProperty({ type: Number, nullable: true }) next_cursor!: number | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
export class RegistrationProgrammeKeyDto {
  @ApiProperty() programme_key!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
}
export class RegistrationProgrammeKeyPageDto {
  @ApiProperty({ type: [RegistrationProgrammeKeyDto] })
  data!: RegistrationProgrammeKeyDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
