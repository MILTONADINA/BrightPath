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
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';

@Module({
  imports: [PrismaModule, EntitlementsModule],
  controllers: [SmsController, SmsMessagesController, SmsBudgetController],
  providers: [
    SmsService,
    SmsSenderService,
    SmsRecipientsService,
    SmsMessagesService,
    SmsBudgetService,
    CommSendPermissionGuard,
    // FR-024 / OWNER-GRANT-001: the guard asks this source; no grant source is
    // decided, so every guarded send is refused (COMM_CAPABILITY_NOT_GRANTED).
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
  ],
  exports: [SmsService, SmsSenderService],
})
export class SmsModule {}
