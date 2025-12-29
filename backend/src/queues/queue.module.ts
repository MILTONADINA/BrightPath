import { Global, Module, forwardRef } from '@nestjs/common';
import { BullModule as NestBullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QueueService } from './queue.service';
import { EmailProcessor } from './processors/email.processor';
import { ReportProcessor } from './processors/report.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ImportProcessor } from './processors/import.processor';
import { EmailModule } from '../communication/email/email.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { PrismaModule } from '../prisma/prisma.module';

import { QUEUE_NAMES } from './queue.constants';

/**
 * Queue Module - BullMQ integration for async job processing
 */
@Global()
@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    EmailModule,
    forwardRef(() => ReportCardsModule),
    NestBullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: configService.get<number>('REDIS_PORT', 6379),
          password: configService.get<string>('REDIS_PASSWORD'),
        },
      }),
      inject: [ConfigService],
    }),
    NestBullModule.registerQueue(
      { name: QUEUE_NAMES.EMAIL },
      { name: QUEUE_NAMES.REPORT },
      { name: QUEUE_NAMES.SMS },
      { name: QUEUE_NAMES.IMPORT },
    ),
  ],
  providers: [
    QueueService,
    EmailProcessor,
    ReportProcessor,
    SmsProcessor,
    ImportProcessor,
  ],
  exports: [QueueService, NestBullModule],
})
export class QueueModule {}
