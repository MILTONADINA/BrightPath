import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query for GET /conversations/messages/:messageId/versions (newest first). */
export class MessageVersionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 2,
    description: 'Return versions strictly older than this version number',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(2)
  @Max(2147483647)
  before_version?: number;
}

/** One sanitized, retained version of a direct message. */
export class MessageVersionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ enum: ['edited', 'retracted'] })
  kind!: 'edited' | 'retracted';

  @ApiProperty({ description: 'Sanitized content as it was before the change' })
  content_sanitized!: string;

  @ApiProperty()
  sanitizer_version!: number;

  @ApiProperty({ format: 'uuid' })
  actor_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class MessageVersionsPageDto {
  @ApiProperty({ type: [MessageVersionDto] })
  items!: MessageVersionDto[];

  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Pass as before_version to fetch the next, older page',
  })
  next_before_version!: number | null;
}
