import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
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

const NOT_BLANK = /\S/;

export class IssueHandoverAuthorityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'The reference the scanner presents for this recipient',
  })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(100)
  recipient_ref!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  valid_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  valid_to!: string;

  @ApiProperty({
    maxLength: 200,
    description: "Where the school's check of the recipient is recorded",
  })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  verification_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;
}

export class RevokeHandoverAuthorityDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;
}

export class ListHandoverAuthoritiesQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class HandoverAuthorityDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty() recipient_ref!: string;
  @ApiProperty({ format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  valid_to!: Date | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  revoked_at!: Date | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

export class HandoverAuthorityPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [HandoverAuthorityDto] }) data!: HandoverAuthorityDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}
