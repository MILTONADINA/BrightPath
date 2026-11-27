import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

// Query DTO for listing announcements.
// Extends PaginationQueryDto so the WHOLE req.query object validates against a
// single whitelist (page/limit/after/before/sort inherited). A separate
// @Query() PaginationQueryDto param would trip forbidNonWhitelisted on the
// filter keys (and vice versa) → 400 on any filter or page param.
export class CommAnnouncementsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by announcement type',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  type?: string;

  @ApiPropertyOptional({
    description: 'Filter by target audience',
    enum: ['all', 'students', 'parents', 'teachers', 'staff', 'class'],
  })
  @IsOptional()
  @IsEnum(['all', 'students', 'parents', 'teachers', 'staff', 'class'])
  target_audience?: string;

  @ApiPropertyOptional({ description: 'Filter by class ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classId?: string;
}

// DTO for creating an announcement
export class CommCreateAnnouncementDto {
  @ApiProperty({
    description: 'Announcement title',
    example: 'School Closed on Monday',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: 'Announcement content/body' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  content!: string;

  @ApiPropertyOptional({
    description: 'Target audience',
    enum: ['all', 'students', 'parents', 'teachers', 'staff', 'class'],
    default: 'all',
  })
  @IsOptional()
  @IsEnum(['all', 'students', 'parents', 'teachers', 'staff', 'class'])
  target_audience?:
    'all' | 'students' | 'parents' | 'teachers' | 'staff' | 'class';

  @ApiPropertyOptional({
    description: 'Target class ID (if class-specific)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    description: 'Priority level',
    enum: ['low', 'normal', 'high'],
    default: 'normal',
  })
  @IsOptional()
  @IsEnum(['low', 'normal', 'high'])
  priority?: 'low' | 'normal' | 'high';

  @ApiPropertyOptional({
    description: 'Expiry date (announcement hidden after this)',
    example: '2026-04-30',
  })
  @IsOptional()
  @IsDateString()
  expires_at?: string;
}

// DTO for updating an announcement
export class CommUpdateAnnouncementDto {
  @ApiPropertyOptional({ description: 'Updated title' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: 'Updated content' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  content?: string;

  @ApiPropertyOptional({
    description: 'Updated target audience',
    enum: ['all', 'students', 'parents', 'teachers', 'staff', 'class'],
  })
  @IsOptional()
  @IsEnum(['all', 'students', 'parents', 'teachers', 'staff', 'class'])
  target_audience?:
    'all' | 'students' | 'parents' | 'teachers' | 'staff' | 'class';

  @ApiPropertyOptional({
    description: 'Whether the announcement is published (publish/unpublish)',
  })
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;
}
