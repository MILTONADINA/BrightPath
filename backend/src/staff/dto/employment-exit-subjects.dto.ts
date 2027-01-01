import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class EmploymentExitSubjectQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class EmploymentExitSubjectView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  staff_number!: string;

  @ApiProperty()
  full_name!: string;
}

export class EmploymentExitSubjectPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [EmploymentExitSubjectView], maxItems: 100 })
  items!: EmploymentExitSubjectView[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
