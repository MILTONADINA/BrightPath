import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { SCHOOL_CAPABILITIES } from '../../role-grants/school-capability.catalogue';

const OPERATION_ID = /^[A-Za-z0-9_.:-]{1,100}$/;
const duties = Object.keys(SCHOOL_CAPABILITIES);

export class DutyPairDto {
  @ApiProperty({ maxLength: 100 })
  @Matches(OPERATION_ID)
  @IsIn(duties, { message: 'Choose a current school duty' })
  operation_a!: string;

  @ApiProperty({ maxLength: 100 })
  @Matches(OPERATION_ID)
  @IsIn(duties, { message: 'Choose a current school duty' })
  operation_b!: string;
}

export class DutyRuleDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DutyRuleDraftDto extends DutyRuleDecisionDto {
  @ApiProperty({ minimum: 0, description: 'Published version drawn from' })
  @IsInt()
  @Min(0)
  @Max(2147483647) // the column is a 32-bit integer
  base_version!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    type: [DutyPairDto],
    maxItems: 200,
    description: 'The complete list of this scope; it replaces the last one',
  })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => DutyPairDto)
  pairs!: DutyPairDto[];
}

export class DutyRulePublishDto extends DutyRuleDecisionDto {
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'A past or absent instant takes effect at publication',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;
}

export class DutyRuleListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  take?: number;
}

export class SchoolDutyRuleDecisionDto extends DutyRuleDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class SchoolDutyRuleDraftDto extends DutyRuleDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class SchoolDutyRulePublishDto extends DutyRulePublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class SchoolDutyRuleListQueryDto extends DutyRuleListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}
