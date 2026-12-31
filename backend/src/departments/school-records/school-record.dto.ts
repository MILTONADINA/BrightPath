import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** The school is named in the path, never in a body or a query. */
export class SchoolRecordPublishDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency key of this write' })
  @IsUUID()
  intent_id!: string;
}

export class SchoolRecordDraftDto extends SchoolRecordPublishDto {
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({ description: 'This version ends the record' })
  @IsOptional()
  @IsBoolean()
  ends?: boolean;
}

export class SchoolRecordListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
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

export class SchoolRecordVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) school_id!: string;
  @ApiProperty() record_key!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ type: 'object', additionalProperties: true })
  payload!: object;
  @ApiProperty() ends!: boolean;
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  published_by!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  published_at!: string | null;
}

export class SchoolRecordInForceDto {
  @ApiProperty() version_no!: number;
  @ApiProperty({ type: 'object', additionalProperties: true })
  payload!: object;
  @ApiProperty() ends!: boolean;
}

/** A listed version; a draft also carries what its review needs (SR-014). */
export class SchoolRecordListItemDto extends SchoolRecordVersionDto {
  @ApiPropertyOptional() drafted_by_name?: string;
  @ApiPropertyOptional({ type: () => SchoolRecordInForceDto })
  in_force?: SchoolRecordInForceDto;
}

export class SchoolRecordPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  nextCursor!: string | null;
}

export class SchoolRecordPageDto {
  @ApiProperty({ type: [SchoolRecordListItemDto] })
  data!: SchoolRecordListItemDto[];
  @ApiProperty({ type: SchoolRecordPageMetaDto })
  meta!: SchoolRecordPageMetaDto;
  // INV-VERIFY-202: an id keyset over live rows.
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
