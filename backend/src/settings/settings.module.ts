import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsAdminController } from './settings-admin.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsService } from './settings.service';
import { SettingsAiService } from './settings-ai.service';
import { SettingsCommsService } from './settings-comms.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    SettingsController,
    SettingsAdminController,
    SettingsIntegrationsController,
  ],
  providers: [SettingsService, SettingsAiService, SettingsCommsService],
  exports: [SettingsService],
})
export class SettingsModule {}
