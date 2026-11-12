import { Module } from '@nestjs/common';
import { SmsService } from './sms.service';
import { SmsSenderService } from './sms-sender.service';
import { SmsRecipientsService } from './sms-recipients.service';
import { SmsMessagesService } from './sms-messages.service';
import { SmsController } from './sms.controller';
import { SmsMessagesController } from './sms-messages.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { EntitlementsModule } from '../../entitlements/entitlements.module';
import { CommSendPermissionGuard } from '../comm-send-permission.guard';
import { IntegrationsModule } from '../../integrations/integrations.module';
import { SmsProviderGate } from './sms-provider-decision-gate.helper';

@Module({
  // Feature 73 FR-017: provider decisions gate every real SMS dispatch.
  imports: [PrismaModule, EntitlementsModule, IntegrationsModule],
  controllers: [SmsController, SmsMessagesController],
  providers: [
    SmsService,
    SmsSenderService,
    SmsRecipientsService,
    SmsMessagesService,
    CommSendPermissionGuard,
    SmsProviderGate,
  ],
  exports: [SmsService],
})
export class SmsModule {}
