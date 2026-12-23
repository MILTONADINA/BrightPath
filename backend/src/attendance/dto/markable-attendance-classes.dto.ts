import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';
import { queryInt } from '../../common/dto/query-int.transform';

/** One LIVE_KEYSET page of the classes the caller may mark. */
export class MarkableAttendanceClassesQueryDto {
  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit = 100;

  @ApiPropertyOptional({
    maxLength: LIST_CURSOR_MAX_LENGTH,
    description: LIST_CURSOR_QUERY_DESCRIPTION,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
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
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({
    nullable: true,
    type: String,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  nextCursor!: string | null;
}

export class MarkableAttendanceClassesResponseDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  paging_mode!: 'LIVE_KEYSET';

  @ApiProperty({ type: [MarkableAttendanceClassDto], maxItems: 100 })
  data!: MarkableAttendanceClassDto[];

  @ApiProperty({ type: MarkableAttendanceClassesMetaDto })
  meta!: MarkableAttendanceClassesMetaDto;
}
