import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { queryInt } from '../../common/dto/query-int.transform';

/** Bounded scan page for the canonical attendance-authorization feed. */
export class MarkableAttendanceClassesQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 100000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  @Transform(({ value }) => queryInt(value))
  page = 1;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit = 100;
}

export class MarkableAttendanceClassDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
}

export class MarkableAttendanceClassesMetaDto {
  @ApiProperty({ minimum: 1 })
  page!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class MarkableAttendanceClassesResponseDto {
  @ApiProperty({ example: true })
  success!: true;

  @ApiProperty({ type: [MarkableAttendanceClassDto] })
  data!: MarkableAttendanceClassDto[];

  @ApiProperty({ type: MarkableAttendanceClassesMetaDto })
  meta!: MarkableAttendanceClassesMetaDto;
}
