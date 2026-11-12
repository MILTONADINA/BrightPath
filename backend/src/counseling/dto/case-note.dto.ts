import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const CASE_NOTE_BODY_MAX_LENGTH = 10000;

export class CreateCaseNoteDto {
  @ApiProperty({ maxLength: CASE_NOTE_BODY_MAX_LENGTH })
  @IsString()
  @IsNotEmpty()
  @MaxLength(CASE_NOTE_BODY_MAX_LENGTH)
  body!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 0,
    description:
      'Version the amendment was written against (0 when the case has no note yet). A stale value returns 409.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version?: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; one version per intent',
  })
  @IsUUID()
  intent_id!: string;
}

export class CaseNoteVersionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  prev_version_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  author_principal_id!: string;

  @ApiProperty()
  body!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class CaseNotePageDto {
  @ApiProperty({ type: [CaseNoteVersionDto] })
  items!: CaseNoteVersionDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

export class CaseNotePageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last version id from the prior page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
