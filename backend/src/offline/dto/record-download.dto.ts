import { IsObject, IsOptional } from 'class-validator';

/** Body for POST /lms/offline/packs/:id/download. */
export class RecordDownloadDto {
  @IsOptional()
  @IsObject()
  device_info?: Record<string, unknown>;
}
