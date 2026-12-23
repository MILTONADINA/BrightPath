import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { PrismaTrialDatabase } from '../tenancy-lifecycle/trial-lifecycle-sql.helper';
import {
  COMMERCIAL_POLICY_AUTHORITY,
  CommercialPolicyAuthority,
  RefusingCommercialPolicyAuthority,
} from './commercial-policy.port';
import { CommercialPolicyService } from './commercial-policy.service';

/**
 * CommercialPolicyController is kept in source and deliberately unregistered:
 * no register row covers commercial-policy drafting or publication, and no
 * self sign-up spec line names it (CTO ruling 2026-12-23). Register it with its
 * release-catalogue entries once a row does.
 */
@Module({
  imports: [AuthModule, PrismaModule],
  providers: [
    // Refusing until the capability owner binds the platform authority.
    {
      provide: COMMERCIAL_POLICY_AUTHORITY,
      useClass: RefusingCommercialPolicyAuthority,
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
