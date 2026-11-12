import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Body for POST /lms/forums (mirrors the portal `createDiscussionForum` input,
 * i.e. `Omit<DiscussionForum, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>`).
 *
 * Server-owned fields are IGNORED even if sent: tenant_id and created_by come
 * from the JWT subject, never the client. Column widths (discussion_forums):
 * title VarChar(500); description is TEXT (unbounded).
 */
export class CreateDiscussionForumDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_locked?: boolean;
}
