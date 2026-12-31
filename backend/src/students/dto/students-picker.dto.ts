import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';

export class StudentPickerQueryDto {
  @ApiPropertyOptional({
    description: 'Part of a name or admission number',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: LIST_CURSOR_QUERY_DESCRIPTION })
  @IsOptional()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;
}

export class StudentPickerItemDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) first_name!: string;
  @ApiProperty({ type: String }) last_name!: string;
  @ApiProperty({ type: String }) admission_number!: string;
}

export class StudentPickerPageDto {
  @ApiProperty({ type: [StudentPickerItemDto], maxItems: 100 })
  items!: StudentPickerItemDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
}
