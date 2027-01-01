import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** GET /hr/employment-choices keyset page (limit 1..100, default 100). */
export class EmploymentChoicesQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Only this person' })
  @IsOptional()
  @IsUUID()
  staff_id?: string;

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
  limit?: number;
}

export class EmploymentChoiceExitDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['scheduled', 'effected'] })
  state!: string;

  @ApiProperty()
  effective_at!: string;
}

export class EmploymentChoiceEmploymentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  current_version!: number;

  @ApiProperty({ type: String, nullable: true })
  effective_from!: string | null;

  @ApiProperty({ type: String, nullable: true })
  effective_to!: string | null;

  @ApiProperty({ type: () => EmploymentChoiceExitDto, nullable: true })
  exit!: EmploymentChoiceExitDto | null;
}

/** One staff member of a school the caller reads, with any current record. */
export class EmploymentChoiceDto {
  @ApiProperty({ format: 'uuid' })
  staff_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  school_name!: string;

  @ApiProperty()
  display_name!: string;

  @ApiProperty({ type: () => EmploymentChoiceEmploymentDto, nullable: true })
  employment!: EmploymentChoiceEmploymentDto | null;
}

export class EmploymentChoicePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: () => [EmploymentChoiceDto] })
  data!: EmploymentChoiceDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}
