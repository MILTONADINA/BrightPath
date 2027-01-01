import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CountryEvidenceQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cursor: the last record of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class CountryEvidenceDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 200 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  record_title!: string;

  @ApiProperty({
    maxLength: 500,
    description:
      'Where the evidence comes from: publisher, document or address',
  })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  record_source!: string;

  @ApiProperty({ format: 'date', description: 'Date of the source' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  source_date!: string;
}

export class CountryEvidenceVerifyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The content digest of the record as it was reviewed',
  })
  @Matches(/^[0-9a-f]{64}$/)
  content_digest!: string;
}

export class CountryEvidenceRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() record_title!: string;
  @ApiProperty() record_source!: string;
  @ApiProperty({ format: 'date' }) source_date!: string;
  @ApiProperty() content_digest!: string;
  @ApiProperty({ description: 'What a country profile cites' }) ref!: string;
  @ApiProperty() verified!: boolean;
  @ApiProperty({ description: 'The caller drafted it, so cannot verify it' })
  drafted_by_me!: boolean;
}

export class CountryEvidencePageDto {
  @ApiProperty({ type: [CountryEvidenceRecordDto] })
  items!: CountryEvidenceRecordDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
