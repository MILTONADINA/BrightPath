import { ApiProperty } from '@nestjs/swagger';

class AcademicProgrammeContentDto {
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty() program_type!: string;
  @ApiProperty({ type: String, example: '3' }) duration_years!: string;
  @ApiProperty() total_credits!: number;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ type: String, nullable: true }) requirements!: string | null;
}

export class AcademicProgrammeDraftResponseDto extends AcademicProgrammeContentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) programme_id!: string;
  @ApiProperty({ format: 'uuid' }) department_id!: string;
  @ApiProperty() is_offered!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty() base_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AcademicProgrammeVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) academic_program_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
}

export class AcademicProgrammeDraftItemDto extends AcademicProgrammeDraftResponseDto {
  @ApiProperty({ type: Number, nullable: true })
  published_version_no!: number | null;
}

export class AcademicProgrammeDraftPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AcademicProgrammeDraftItemDto] })
  items!: AcademicProgrammeDraftItemDto[];

  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class AcademicProgrammeItemDto extends AcademicProgrammeContentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) department_id!: string;
  @ApiProperty({ type: Boolean, nullable: true }) is_offered!: boolean | null;
  @ApiProperty({ type: Number, nullable: true }) version_no!: number | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_from!: string | null;
}

export class AcademicProgrammeDepartmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
}

export class AcademicProgrammeDepartmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AcademicProgrammeDepartmentDto] })
  items!: AcademicProgrammeDepartmentDto[];

  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class AcademicProgrammePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [AcademicProgrammeItemDto] })
  items!: AcademicProgrammeItemDto[];

  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
