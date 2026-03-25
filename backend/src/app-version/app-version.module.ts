import { Module } from '@nestjs/common';
import { AppVersionController } from './app-version.controller';

/**
 * Exposes GET /api/v1/app/version-check for native app version gating.
 * No service layer needed — version data comes directly from ConfigService.
 */
@Module({
  controllers: [AppVersionController],
})
export class AppVersionModule {}
