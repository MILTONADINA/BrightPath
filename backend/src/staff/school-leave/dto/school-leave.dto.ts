import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { DAYS } from '../../work-leave/dto/work-leave-leave.dto';
import { DAY } from '../../work-leave/dto/work-leave-terms.dto';

const CODE = /^[A-Z][A-Z0-9_]{0,39}$/;

/** One kind of leave of a policy draft: typed values, stored in typed columns. */
export class SchoolLeaveKindDto {
  @ApiProperty({ example: 'ANNUAL' })
  @Matches(CODE)
  code!: string;

  @ApiProperty({ example: 'ANNUAL', description: 'Shown to managers' })
  @Matches(CODE)
  category!: string;

  @ApiProperty({ example: '21', description: 'Days in one calendar year' })
  @Matches(DAYS)
  days_per_year!: string;

  @ApiProperty({ minimum: 0, maximum: 365 })
  @IsInt()
  @Min(0)
  @Max(365)
  notice_days!: number;

  @ApiProperty()
  @IsBoolean()
  half_days_allowed!: boolean;
}

export class SchoolLeaveDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: '2027-01-01' })
  @Matches(DAY)
  effective_from!: string;

  @ApiProperty({ type: [SchoolLeaveKindDto] })
  @ValidateNested({ each: true })
  @Type(() => SchoolLeaveKindDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  kinds!: SchoolLeaveKindDto[];
}

export class SchoolLeavePublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  draft_id!: string;

  @ApiProperty({ minimum: 1, maximum: 2147483647, description: 'Reviewed' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  revision!: number;
}

export class SchoolLeaveRequestDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: 'ANNUAL' })
  @Matches(CODE)
  leave_type_code!: string;

  @ApiProperty({ example: '2027-04-06' })
  @Matches(DAY)
  start_date!: string;

  @ApiProperty({ example: '2027-04-08' })
  @Matches(DAY)
  end_date!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  half_day?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class SchoolLeaveAppealDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  grounds!: string;
}
