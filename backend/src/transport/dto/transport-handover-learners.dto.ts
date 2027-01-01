import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListHandoverLearnersQueryDto {
  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Part of a name or of an admission number',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class HandoverLearnerDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() full_name!: string;
  @ApiProperty() admission_number!: string;
}

export class HandoverLearnerPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [HandoverLearnerDto] }) data!: HandoverLearnerDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}
