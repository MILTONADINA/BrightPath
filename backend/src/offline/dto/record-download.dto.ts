import { IsObject, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Body for POST /lms/offline/packs/:id/download. */
export class RecordDownloadDto {
  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  device_info?: Record<string, unknown>;
}
