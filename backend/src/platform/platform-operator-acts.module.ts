import { Module } from '@nestjs/common';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PlatformOperatorActs } from './platform-operator-acts';

@Module({
  imports: [PrismaModule, RoleGrantsModule],
  providers: [PlatformOperatorActs],
  exports: [PlatformOperatorActs],
})
export class PlatformOperatorActsModule {}
