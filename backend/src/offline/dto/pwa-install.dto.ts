import { IsIn, IsObject, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** Body for POST /lms/pwa/install. */
export class PwaInstallDto {
  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  device_info?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: ['browser', 'store'] })
  @IsOptional()
  @IsIn(['browser', 'store'])
  install_source?: 'browser' | 'store';
}
