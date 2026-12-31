import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Feature 55 GR-07. Whether a hold is legal and how long it lasts is data. */
export class DraftEvidenceHoldDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ enum: ['PLACE', 'RELEASE'] })
  @IsIn(['PLACE', 'RELEASE'])
  action!: 'PLACE' | 'RELEASE';

  @ApiProperty({
    enum: ['file_object', 'file_record', 'conversation_message'],
  })
  @IsIn(['file_object', 'file_record', 'conversation_message'])
  targetType!: 'file_object' | 'file_record' | 'conversation_message';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  targetId!: string;

  @ApiProperty({ description: 'Name of this hold on the target' })
  @Matches(/^[a-z0-9][a-z0-9-]{0,63}$/)
  holdRef!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @MinLength(1)
  @MaxLength(200)
  purpose!: string;

  @ApiProperty()
  @IsBoolean()
  legalHold!: boolean;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  expiresAt?: string;
}
