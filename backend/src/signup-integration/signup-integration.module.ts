import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from '../auth/bff-web-session.runtime';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityModule } from '../release-authority/release-authority.module';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { SignupPersonBffController } from './signup-person-bff.controller';
import {
  SIGNUP_PERSON_BFF_RUNTIME,
  createSignupPersonBffRuntime,
} from './signup-person-bff.runtime';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { SignupApprovalBoundary } from './signup-approval-boundary.helper';

/** Routes have a refusing null runtime unless verified practice AND explicit config exist. */
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    ReleaseAuthorityModule,
    ApproverGrantsModule,
  ],
  controllers: [SignupPersonBffController],
  providers: [
    SignupApprovalBoundary,
    {
      provide: SIGNUP_PERSON_BFF_RUNTIME,
      inject: [PrismaService, RELEASE_AUTHORITY_BOOT, BFF_WEB_SESSION_RUNTIME],
      useFactory: (
        db: PrismaService,
        boot: ReleaseAuthorityBootSource,
        bff: BffWebSessionRuntime | null,
      ) => createSignupPersonBffRuntime(db, boot, bff),
    },
  ],
  exports: [SignupApprovalBoundary],
})
export class SignupIntegrationModule {}
