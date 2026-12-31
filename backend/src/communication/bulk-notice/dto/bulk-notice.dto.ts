import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const BULK_NOTICE_PAGE_MAX = 100;

export class BulkNoticePageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: BULK_NOTICE_PAGE_MAX })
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

/** The stored class is the audience; a request never names recipients. */
export class CreateBulkNoticeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ maxLength: 120 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @ApiProperty({ maxLength: 1000 })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  body!: string;
}

export class DecideBulkNoticeDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';
}

export class BulkNoticeAudienceDto {
  @ApiProperty({ format: 'uuid' }) class_id!: string;
  @ApiProperty() class_name!: string;
}

export class BulkNoticeAudiencePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [BulkNoticeAudienceDto], maxItems: 100 })
  items!: BulkNoticeAudienceDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class BulkNoticeLeftOutReasonDto {
  @ApiProperty({
    enum: [
      'consent_withdrawn',
      'blocked',
      'opted_out',
      'no_current_relationship',
    ],
  })
  reason!: string;

  @ApiProperty() count!: number;
}

/** Guardian accounts left out, as numbers only. */
export class BulkNoticeLeftOutDto {
  @ApiProperty() will_receive!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Null when fewer than 5 are left out',
  })
  total!: number | null;

  @ApiProperty({
    type: () => [BulkNoticeLeftOutReasonDto],
    nullable: true,
    maxItems: 4,
    description: 'Null when fewer than 5 are left out',
  })
  by_reason!: BulkNoticeLeftOutReasonDto[] | null;
}

export class BulkNoticeDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() class_name!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ enum: ['pending', 'sent', 'rejected'] }) status!: string;
  @ApiProperty() estimated_count!: number;
  @ApiProperty() recipient_count!: number;
  @ApiProperty() requested_by_me!: boolean;
  @ApiProperty() created_at!: string;
  @ApiPropertyOptional({
    type: () => BulkNoticeLeftOutDto,
    description: 'For the approver: before the decision and in its answer',
  })
  left_out?: BulkNoticeLeftOutDto;
  @ApiProperty({
    enum: ['TEST'],
    description: 'Nothing leaves the platform',
  })
  transport!: 'TEST';
}

export class BulkNoticePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [BulkNoticeDto], maxItems: 100 })
  items!: BulkNoticeDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
