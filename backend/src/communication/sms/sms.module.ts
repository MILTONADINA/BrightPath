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
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';

@Module({
  imports: [PrismaModule, EntitlementsModule],
  controllers: [SmsController, SmsMessagesController],
  providers: [
    SmsService,
    SmsSenderService,
    SmsRecipientsService,
    SmsMessagesService,
    CommSendPermissionGuard,
    CommunicationProviderAdmissionService,
  ],
  exports: [SmsService],
})
export class SmsModule {}
