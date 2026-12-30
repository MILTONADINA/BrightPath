import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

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
}
