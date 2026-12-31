import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { PrismaTrialDatabase } from '../tenancy-lifecycle/trial-lifecycle-sql.helper';
import { RosterCommercialPolicyAuthority } from './commercial-policy-authority';
import { CommercialPolicyController } from './commercial-policy.controller';
import {
  COMMERCIAL_POLICY_AUTHORITY,
  type CommercialPolicyAuthority,
} from './commercial-policy.port';
import { CommercialPolicyService } from './commercial-policy.service';

@Module({
  imports: [AuthModule, PrismaModule, TenancyLifecycleModule],
  controllers: [CommercialPolicyController],
  providers: [
    {
      provide: COMMERCIAL_POLICY_AUTHORITY,
      useClass: RosterCommercialPolicyAuthority,
    },
    {
      provide: CommercialPolicyService,
      inject: [PrismaService, COMMERCIAL_POLICY_AUTHORITY],
      useFactory: (db: PrismaService, authority: CommercialPolicyAuthority) =>
        new CommercialPolicyService(new PrismaTrialDatabase(db), authority),
    },
  ],
})
export class CommercialPolicyModule {}
