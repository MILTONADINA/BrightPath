import { Module, Global } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { HealthController } from './health.controller';
import { HealthAdminController } from './health-admin.controller';
import { HealthAdminChecksController } from './health-admin-checks.controller';
import { SentryService } from './monitoring/sentry.service';
import { EncryptionService } from './encryption.service';

@Global()
@Module({
  controllers: [
    HealthController,
    HealthAdminController,
    HealthAdminChecksController,
  ],
  providers: [
    SentryService,
    EncryptionService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
  exports: [SentryService, EncryptionService],
})
export class CommonModule {}
