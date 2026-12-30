import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class NamedLifecycleSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  organization_id!: string;
}

export class NamedLifecyclePageQueryDto extends NamedLifecycleSchoolQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 50;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  after?: string;
}

export class NamedLifecycleIntentDto {
  @ApiProperty({ maxLength: 128 })
  @IsString()
  @Matches(/^[A-Za-z0-9._:-]{8,128}$/)
  intent_id!: string;
}

export class NamedLifecycleEndDto extends NamedLifecycleIntentDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class NamedLifecycleEndViewDto {
  @ApiProperty({ format: 'uuid' }) policy_id!: string;
  @ApiProperty({ format: 'uuid' }) ended_by!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class NamedLifecyclePageMetaDto {
  @ApiProperty() limit!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
