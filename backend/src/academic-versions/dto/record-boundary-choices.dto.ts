import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { AcademicVersionPageMetaDto } from './academic-version-page-response.dto';

/**
 * Feature 31 FR-005.b (B1229-AC1, B1229-AC2): the lists the academic screens
 * choose from, so no person types a record id.
 */
export class RecordBoundaryChoiceQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Last id of the page' })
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

export class RecordBoundaryPublishedCalendarDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version_no!: number;
}

export class RecordBoundaryYearChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date' }) start_date!: string;
  @ApiProperty({ format: 'date' }) end_date!: string;
  @ApiProperty({ type: RecordBoundaryPublishedCalendarDto, nullable: true })
  published_calendar!: RecordBoundaryPublishedCalendarDto | null;
}

export class RecordBoundaryYearChoicePageDto {
  @ApiProperty({ type: [RecordBoundaryYearChoiceDto] })
  data!: RecordBoundaryYearChoiceDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: AcademicVersionPageMetaDto })
  meta!: AcademicVersionPageMetaDto;
}

export class RecordBoundaryStaffChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() staff_number!: string;
  @ApiProperty() name!: string;
}

export class RecordBoundaryStaffChoicePageDto {
  @ApiProperty({ type: [RecordBoundaryStaffChoiceDto] })
  data!: RecordBoundaryStaffChoiceDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: AcademicVersionPageMetaDto })
  meta!: AcademicVersionPageMetaDto;
}
