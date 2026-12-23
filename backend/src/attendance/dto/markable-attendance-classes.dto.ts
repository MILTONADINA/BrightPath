import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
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

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Opaque cursor: the `meta.nextCursor` of the previous page. When given, `page` is ignored.',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class MarkableAttendanceClassDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ nullable: true, type: String })
  code!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  capacity!: number | null;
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
