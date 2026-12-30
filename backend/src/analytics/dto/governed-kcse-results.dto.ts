import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Feature 55 GR-09. No grade or points vocabulary is defined here. */
export class DraftKcseResultDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ enum: ['RECORD', 'WITHDRAW'] })
  @IsIn(['RECORD', 'WITHDRAW'])
  action!: 'RECORD' | 'WITHDRAW';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subjectId!: string;

  @ApiProperty()
  @IsInt()
  @Min(1900)
  @Max(9999)
  year!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  meanScore?: number;

  @ApiPropertyOptional({ maxLength: 16 })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(16)
  grade?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  points?: number;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  stream?: string;
}
