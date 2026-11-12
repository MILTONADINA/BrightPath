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
import { ConsentsModule } from '../../consents/consents.module';
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';

@Module({
  // Feature 83 FR-008/FR-017: the provider path stops at the privacy gate.
  imports: [PrismaModule, EntitlementsModule, ConsentsModule],
  controllers: [SmsController, SmsMessagesController, SmsBudgetController],
  providers: [
    SmsService,
    SmsSenderService,
    SmsRecipientsService,
    SmsMessagesService,
    SmsBudgetService,
    CommSendPermissionGuard,
    DependentProcessingGate,
  ],
  exports: [SmsService, SmsSenderService],
})
export class SmsModule {}
