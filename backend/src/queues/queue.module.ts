// Pre-load .env before module evaluation to read REDIS_ENABLED
import 'dotenv/config';

import { Global, Module, DynamicModule, forwardRef } from '@nestjs/common';
import { BullModule as NestBullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QueueService } from './queue.service';
import { MockQueueService } from './mock-queue.service';
import { EmailProcessor } from './processors/email.processor';
import { ReportProcessor } from './processors/report.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ImportProcessor } from './processors/import.processor';
import { EmailModule } from '../communication/email/email.module';
import { SmsModule } from '../communication/sms/sms.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { PrismaModule } from '../prisma/prisma.module';

import { QUEUE_NAMES } from './queue.constants';

/**
 * Queue Module - BullMQ integration for async job processing
 * When REDIS_ENABLED=false, uses a mock queue service that logs jobs
 */
@Global()
@Module({})
export class QueueModule {
  static forRoot(): DynamicModule {
    const isRedisEnabled = process.env.REDIS_ENABLED?.toLowerCase() === 'true';

    if (!isRedisEnabled) {
      // Return minimal module with mock service when Redis is disabled
      return {
        module: QueueModule,
        imports: [ConfigModule, PrismaModule],
        providers: [
          {
            provide: QueueService,
            useClass: MockQueueService,
          },
        ],
        exports: [QueueService],
      };
    }

    // Full BullMQ module when Redis is enabled
    return {
      module: QueueModule,
      imports: [
        ConfigModule,
        PrismaModule,
        EmailModule,
        SmsModule,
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
    };
  }
}
