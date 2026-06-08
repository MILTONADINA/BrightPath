import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNotEmpty,
  MaxLength,
  IsIn,
} from 'class-validator';

const TARGET_AUDIENCES = [
  'all',
  'students',
  'parents',
  'teachers',
  'staff',
  'class',
] as const;

export class CreateAnnouncementDto {
  @ApiProperty({ description: 'Announcement title', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @ApiProperty({ description: 'Announcement content' })
  @IsString()
  @IsNotEmpty()
  content!: string;

  @ApiPropertyOptional({
    description: 'Target audience',
    example: 'all',
    enum: TARGET_AUDIENCES,
  })
  @IsOptional()
  @IsIn(TARGET_AUDIENCES)
  target_audience?: string;

  @ApiPropertyOptional({ description: 'Expiry date (ISO string)' })
  @IsOptional()
  @IsString()
  expires_at?: string;
}

export class UpdateAnnouncementDto {
  @ApiPropertyOptional({ description: 'Announcement title', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ description: 'Announcement content' })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({
    description: 'Target audience',
    enum: TARGET_AUDIENCES,
  })
  @IsOptional()
  @IsIn(TARGET_AUDIENCES)
  target_audience?: string;

  @ApiPropertyOptional({ description: 'Expiry date (ISO string)' })
  @IsOptional()
  @IsString()
  expires_at?: string;
}
