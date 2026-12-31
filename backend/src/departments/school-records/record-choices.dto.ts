import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const RECORD_CHOICE_KINDS = [
  'staff',
  'learner',
  'department',
  'subject',
  'team',
] as const;
export type RecordChoiceKind = (typeof RECORD_CHOICE_KINDS)[number];

/** The school is the session's, never a query or a path value. */
export class RecordChoiceQueryDto {
  @ApiProperty({ enum: RECORD_CHOICE_KINDS })
  @IsIn(RECORD_CHOICE_KINDS)
  kind!: RecordChoiceKind;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  /** Words of a name; every word must appear. */
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  /** Rows already on screen, to name them. Comma separated, at most 100. */
  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',') : value,
  )
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  ids?: string[];
}

export class RecordChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() display_name!: string;
  @ApiProperty({ type: String, nullable: true }) position!: string | null;
}

export class RecordChoicePageMetaDto {
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class RecordChoicePageDto {
  @ApiProperty({ type: [RecordChoiceDto] }) data!: RecordChoiceDto[];
  @ApiProperty({ type: RecordChoicePageMetaDto })
  meta!: RecordChoicePageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
