import { Module } from '@nestjs/common';
import { SmsService } from './sms.service';
import { SmsSenderService } from './sms-sender.service';
import { SmsRecipientsService } from './sms-recipients.service';
import { SmsMessagesService } from './sms-messages.service';
import { SmsController } from './sms.controller';
import { SmsMessagesController } from './sms-messages.controller';
import { SmsBudgetService } from './sms-budget.service';
import { SmsBudgetController } from './sms-budget.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { EntitlementsModule } from '../../entitlements/entitlements.module';
import { CommSendPermissionGuard } from '../comm-send-permission.guard';
import { IntegrationsModule } from '../../integrations/integrations.module';
import { SmsProviderGate } from './sms-provider-decision-gate.helper';
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { ConsentsModule } from '../../consents/consents.module';
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';

@Module({
  // Feature 73 FR-017: provider decisions gate every real SMS dispatch.
  // Feature 83 FR-008/FR-017: the provider path stops at the privacy gate.
  imports: [
    PrismaModule,
    EntitlementsModule,
    IntegrationsModule,
    ConsentsModule,
  ],
  controllers: [SmsController, SmsMessagesController, SmsBudgetController],
  providers: [
    SmsService,
    SmsSenderService,
    SmsRecipientsService,
    SmsMessagesService,
    SmsBudgetService,
    CommSendPermissionGuard,
    SmsProviderGate,
    CommunicationProviderAdmissionService,
    DependentProcessingGate,
    // FR-024 / OWNER-GRANT-001: the guard asks this source; no grant source is
    // decided, so every guarded send is refused (COMM_CAPABILITY_NOT_GRANTED).
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
  ],
  exports: [SmsService, SmsSenderService],
})
export class SmsModule {}
