import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsAdminController } from './settings-admin.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsIntegrationsExtController } from './settings-integrations-ext.controller';
import { SettingsSystemController } from './settings-system.controller';
import { SettingsDataPrivacyController } from './settings-data-privacy.controller';
import { CountryProfilesController } from './country-profiles.controller';
import { SettingsService } from './settings.service';
import { SettingsAiService } from './settings-ai.service';
import { SettingsCommsService } from './settings-comms.service';
import { SettingsIntegrationsExtService } from './settings-integrations-ext.service';
import { SettingsSystemService } from './settings-system.service';
import { SettingsDataPrivacyService } from './settings-data-privacy.service';
import { CountryEvidenceController } from './country-evidence.controller';
import { CountryEvidenceService } from './country-evidence.service';
import { CountryProfilesService } from './country-profiles.service';
import { CountryProfilePublishGuard } from './country-profiles-publish.guard';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [RoleGrantsModule, PrismaModule, CommonModule],
  controllers: [
    SettingsController,
    SettingsAdminController,
    SettingsIntegrationsController,
    SettingsIntegrationsExtController,
    SettingsSystemController,
    SettingsDataPrivacyController,
    CountryProfilesController,
    CountryEvidenceController,
  ],
  providers: [
    SettingsService,
    SettingsAiService,
    SettingsCommsService,
    SettingsIntegrationsExtService,
    SettingsSystemService,
    SettingsDataPrivacyService,
    CountryProfilesService,
    CountryEvidenceService,
    CountryProfilePublishGuard,
  ],
  exports: [SettingsService],
})
export class SettingsModule {}
