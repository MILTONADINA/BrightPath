import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersProfileService } from './users-profile.service';
import { UsersRolesService } from './users-roles.service';
import { UsersController } from './users.controller';
import { UsersPreferencesController } from './users-preferences.controller';
import { UsersAdminController } from './users-admin.controller';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [SecurityModule],
  providers: [UsersService, UsersProfileService, UsersRolesService],
  controllers: [
    UsersController,
    UsersPreferencesController,
    UsersAdminController,
  ],
})
export class UsersModule {}
