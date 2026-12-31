import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { ProviderCallbackAccountsController } from './governed-callback-accounts.controller';
import { ProviderCallbackAccountsService } from './governed-callback-accounts.service';

/**
 * Feature 55 GR-05. PLATFORM_OPERATOR_AUTHORITY is deliberately unbound: the
 * service then refuses every operator. Importing this module into the
 * application belongs to the module-registration owner.
 */
@Module({
  imports: [PrismaModule],
  controllers: [ProviderCallbackAccountsController],
  providers: [GovernedRecords, ProviderCallbackAccountsService],
})
export class ProviderCallbackAccountsModule {}
