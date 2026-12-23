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
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../outbox/comm-stored-grants';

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
    // FR-024 / feature 30 FR-073: the stored named school grants.
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
  ],
  exports: [SmsService, SmsSenderService],
})
export class SmsModule {}
