/** Feature 31 FR-003.b and FR-001.b: the academic set-up screens' two reads. */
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
import { AcademicYearCreateViewDto } from './academic-year-create.dto';

export class AcademicSetupListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The nextCursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class AcademicStaffChoiceQueryDto extends AcademicSetupListQueryDto {
  @ApiPropertyOptional({ maxLength: 100, description: 'Part of the name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class AcademicSetupPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class AcademicYearPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [AcademicYearCreateViewDto] })
  data!: AcademicYearCreateViewDto[];
  @ApiProperty({ type: AcademicSetupPageMetaDto })
  meta!: AcademicSetupPageMetaDto;
}

export class AcademicStaffChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, nullable: true }) display_name!: string | null;
}

export class AcademicStaffChoicePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [AcademicStaffChoiceDto] })
  data!: AcademicStaffChoiceDto[];
  @ApiProperty({ type: AcademicSetupPageMetaDto })
  meta!: AcademicSetupPageMetaDto;
}
