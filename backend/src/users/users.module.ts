import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersProfileService } from './users-profile.service';
import { UsersController } from './users.controller';
import { SecurityModule } from '../security/security.module';

@Module({
  imports: [SecurityModule],
  providers: [UsersService, UsersProfileService],
  controllers: [UsersController],
})
export class UsersModule {}
