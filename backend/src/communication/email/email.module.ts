import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { ApiReplayModule } from '../../common/api-replay/api-replay.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SystemEmailIssuanceStore } from './system-email/system-email-issuance.store';
import { SystemEmailResolverRegistry } from './system-email/system-email-resolver.registry';
import { SystemEmailBoundaryService } from './system-email/system-email-boundary.service';

/**
 * BPB-API-REPLAY FR-006: email (the one V1 external effect) is initiated only
 * through ApiReplayEffectBoundaryService, exported by ApiReplayModule.
 */
@Module({
  imports: [PrismaModule, ApiReplayModule],
  providers: [
    EmailService,
    EmailSenderService,
    EmailTemplatesService,
    SystemEmailResolverRegistry,
    {
      provide: SystemEmailBoundaryService,
      inject: [PrismaService, SystemEmailResolverRegistry],
      useFactory: (
        prisma: PrismaService,
        registry: SystemEmailResolverRegistry,
      ) =>
        new SystemEmailBoundaryService(
          new SystemEmailIssuanceStore(prisma),
          registry,
        ),
    },
  ],
  exports: [
    EmailService,
    SystemEmailBoundaryService,
    SystemEmailResolverRegistry,
  ],
})
export class EmailModule {}
