import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { queryInt } from '../../common/dto/query-int.transform';

/** Bounded scan page for the canonical attendance-authorization feed. */
export class MarkableAttendanceClassesQueryDto {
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
      'Opaque cursor: the `meta.nextCursor` of the previous page.',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class MarkableAttendanceClassDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'The class name, for the chooser' })
  name!: string;
}

export class MarkableAttendanceClassesMetaDto {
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

/** The page, beside the `success` flag of the answer. */
export class MarkableAttendanceClassesResponseDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [MarkableAttendanceClassDto] })
  data!: MarkableAttendanceClassDto[];

  @ApiProperty({ type: MarkableAttendanceClassesMetaDto })
  meta!: MarkableAttendanceClassesMetaDto;
}
