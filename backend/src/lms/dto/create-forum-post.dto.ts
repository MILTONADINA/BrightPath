import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Body for POST /lms/forums/:forumId/posts (mirrors the portal
 * `createForumPost` input: `{ content; parent_post_id?; attachments? }`).
 *
 * Server-owned fields are IGNORED even if sent: tenant_id and author_id come
 * from the JWT subject; forum_id comes from the path. Columns (forum_posts):
 * content is TEXT (unbounded); attachments is JSONB.
 */
export class CreateForumPostDto {
  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  content!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  parent_post_id?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  attachments?: Record<string, unknown>;
}
