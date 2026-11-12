import { IsArray, IsOptional, ArrayMaxSize } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body for POST /integrations/google-classroom/sync. The portal forwards the
 * list of courses it pulled from the Google Classroom API; the backend records
 * the sync (last_synced_at + active state) and reports how many were synced.
 */
export class SyncClassroomDto {
  @ApiPropertyOptional({
    description: 'Courses fetched from the Google Classroom API',
    type: 'array',
    items: { type: 'object' },
    maxItems: 100,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  courses?: Array<Record<string, unknown>>;
}
