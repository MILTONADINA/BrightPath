import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { PlatformPerformanceController } from './platform-performance.controller';
import { PlatformPerformanceService } from './platform-performance.service';
import { RequestTelemetryInterceptor } from './request-telemetry.interceptor';
import { RequestTelemetryRecorder } from './request-telemetry.recorder';

@Module({
  imports: [PrismaModule],
  controllers: [PlatformPerformanceController],
  providers: [
    PlatformPerformanceService,
    RequestTelemetryRecorder,
    { provide: APP_INTERCEPTOR, useClass: RequestTelemetryInterceptor },
  ],
})
export class PlatformPerformanceModule {}
