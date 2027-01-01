import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** The Grade Levels screen's create: the school and the intent are required. */
export class GradeLevelSetupCreateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ example: 'Grade 1', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'G1', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code!: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(0)
  @Max(20)
  level!: number;

  @ApiProperty({ example: 'primary', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  education_level!: string;
}

export class GradeLevelSchoolsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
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

export class GradeLevelSchoolDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class GradeLevelSchoolMetaDto {
  @ApiProperty()
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class GradeLevelSchoolPageDto {
  @ApiProperty({ type: [GradeLevelSchoolDto], maxItems: 100 })
  data!: GradeLevelSchoolDto[];

  @ApiProperty({ type: GradeLevelSchoolMetaDto })
  meta!: GradeLevelSchoolMetaDto;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
