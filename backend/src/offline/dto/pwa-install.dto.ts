import { IsIn, IsObject, IsOptional } from 'class-validator';

/** Body for POST /lms/pwa/install. */
export class PwaInstallDto {
  @IsOptional()
  @IsObject()
  device_info?: Record<string, unknown>;

  @IsOptional()
  @IsIn(['browser', 'store'])
  install_source?: 'browser' | 'store';
}
