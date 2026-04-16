import { Module } from '@nestjs/common';
import { SmsService } from './sms.service';
import { SmsSenderService } from './sms-sender.service';
import { SmsRecipientsService } from './sms-recipients.service';
import { SmsController } from './sms.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SmsController],
  providers: [SmsService, SmsSenderService, SmsRecipientsService],
  exports: [SmsService],
})
export class SmsModule {}
