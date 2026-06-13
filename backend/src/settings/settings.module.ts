import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsAdminController } from './settings-admin.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsSystemController } from './settings-system.controller';
import { SettingsService } from './settings.service';
import { SettingsAiService } from './settings-ai.service';
import { SettingsCommsService } from './settings-comms.service';
import { SettingsSystemService } from './settings-system.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [
    SettingsController,
    SettingsAdminController,
    SettingsIntegrationsController,
    SettingsSystemController,
  ],
  providers: [
    SettingsService,
    SettingsAiService,
    SettingsCommsService,
    SettingsSystemService,
  ],
  exports: [SettingsService],
})
export class SettingsModule {}
