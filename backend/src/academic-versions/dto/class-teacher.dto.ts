/** Feature 31 FR-001.c: the class teacher of a section. */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_PATTERN,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';

export class ClassTeacherListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maxLength: LIST_CURSOR_MAX_LENGTH,
    description: LIST_CURSOR_QUERY_DESCRIPTION,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_PATTERN)
  cursor?: string;
}

export class ClassTeacherAssignDto {
  @ApiProperty({
    format: 'uuid',
    description: 'A staff id from GET /academic/staff-choices',
  })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'One per reviewed action; a retry reuses it',
  })
  @IsUUID()
  intent_id!: string;
}

export class ClassTeacherClearQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'One per reviewed action; a retry reuses it',
  })
  @IsUUID()
  intent_id!: string;
}

export class ClassTeacherNameDto {
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ type: String, nullable: true }) display_name!: string | null;
}

export class ClassTeacherSectionDto {
  @ApiProperty({ format: 'uuid' }) section_id!: string;
  @ApiProperty() section_name!: string;
  @ApiProperty({ type: String, nullable: true }) class_name!: string | null;
  @ApiProperty({ type: String, nullable: true })
  academic_year_name!: string | null;
  @ApiProperty({ type: ClassTeacherNameDto, nullable: true })
  teacher!: ClassTeacherNameDto | null;
}

export class ClassTeacherPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  nextCursor!: string | null;
}

export class ClassTeacherPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ClassTeacherSectionDto] })
  data!: ClassTeacherSectionDto[];
  @ApiProperty({ type: ClassTeacherPageMetaDto })
  meta!: ClassTeacherPageMetaDto;
}

export class ClassTeacherWrittenDto {
  @ApiProperty({ format: 'uuid' }) section_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  teacher_staff_id!: string | null;
}
