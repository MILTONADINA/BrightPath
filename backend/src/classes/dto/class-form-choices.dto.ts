import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ClassFormClassesQueryDto {
  @ApiPropertyOptional({ maxLength: 512, description: 'Next page cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ClassFormGradeLevelRefDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() level!: number;
}

export class ClassFormYearRefDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class ClassFormTeacherProfileDto {
  @ApiProperty({ nullable: true, type: String }) full_name!: string | null;
}

export class ClassFormTeacherDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: ClassFormTeacherProfileDto, nullable: true })
  profiles!: ClassFormTeacherProfileDto | null;
}

export class ClassFormCountDto {
  @ApiProperty() student_enrollments!: number;
}

export class ClassFormClassDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  grade_level_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  academic_year_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  class_teacher_id!: string | null;
  @ApiProperty({ nullable: true, type: Number }) capacity!: number | null;
  @ApiProperty({ nullable: true, type: String }) room_number!: string | null;
  @ApiProperty({ type: ClassFormGradeLevelRefDto, nullable: true })
  grade_levels!: ClassFormGradeLevelRefDto | null;
  @ApiProperty({ type: ClassFormYearRefDto, nullable: true })
  academic_years!: ClassFormYearRefDto | null;
  @ApiProperty({ type: ClassFormTeacherDto, nullable: true })
  staff!: ClassFormTeacherDto | null;
  @ApiProperty({ type: ClassFormCountDto }) _count!: ClassFormCountDto;
}

export class ClassFormPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class ClassFormClassPageDto {
  @ApiProperty({ type: [ClassFormClassDto], maxItems: 100 })
  data!: ClassFormClassDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: ClassFormPageMetaDto }) meta!: ClassFormPageMetaDto;
}

export class ClassFormGradeLevelDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() level!: number;
}
