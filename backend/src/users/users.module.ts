import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersProfileService } from './users-profile.service';
import { UsersRolesService } from './users-roles.service';
import { UsersRolesAdminService } from './users-roles-admin.service';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { UsersLocalePreferencesService } from './users-locale-preferences.service';
import { UsersAccessibilityPreferencesService } from './users-accessibility-preferences.service';
import { UsersOrganizationService } from './users-organization.service';
import { UsersController } from './users.controller';
import { UsersOrganizationController } from './users-organization.controller';
import { UsersPreferencesController } from './users-preferences.controller';
import { UsersAdminController } from './users-admin.controller';
import { UsersDeprovisionController } from './users-deprovision.controller';
import { UserRolesController } from './user-roles.controller';
import { ProfilesController } from './profiles.controller';
import { UsersProfilePagesController } from './users-profile-pages.controller';
import { UsersNotificationPreferencesController } from './users-notification-preferences.controller';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [SecurityModule],
  providers: [
    UsersService,
    UsersProfileService,
    UsersRolesService,
    UsersRolesAdminService,
    UsersNotificationPreferencesService,
    UsersLocalePreferencesService,
    UsersAccessibilityPreferencesService,
    UsersOrganizationService,
  ],
  controllers: [
    UsersController,
    UsersOrganizationController,
    UsersPreferencesController,
    UsersAdminController,
    UsersDeprovisionController,
    UserRolesController,
    ProfilesController,
    UsersProfilePagesController,
    UsersNotificationPreferencesController,
  ],
})
export class UsersModule {}
