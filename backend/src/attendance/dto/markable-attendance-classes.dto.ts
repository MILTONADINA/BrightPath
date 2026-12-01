import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { queryInt } from '../../common/dto/query-int.transform';
import { LIST_CURSOR_ID_DTO_PATTERN } from '../../common/bound-list-cursor.helper';

/** Bounded scan page for the canonical attendance-authorization feed. */
export class MarkableAttendanceClassesQueryDto {
  @ApiPropertyOptional({
    default: 1,
    minimum: 1,
    maximum: 1,
    description: 'Use continuation cursors for later pages',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1)
  @Transform(({ value }) => queryInt(value))
  page = 1;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit = 100;

  @ApiPropertyOptional({
    maxLength: 220,
    description:
      'Opaque integrity-bound nextCursor for the same endpoint, filters, tenant and school scope',
  })
  @IsOptional()
  @IsString()
  @MaxLength(220)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;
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

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Cursor of the next page; null when no more pages exist.',
  })
  nextCursor!: string | null;
}

export class MarkableAttendanceClassesResponseDto {
  @ApiProperty({ example: true })
  success!: true;

  @ApiProperty({ type: [MarkableAttendanceClassDto] })
  data!: MarkableAttendanceClassDto[];

  @ApiProperty({ type: MarkableAttendanceClassesMetaDto })
  meta!: MarkableAttendanceClassesMetaDto;
}
