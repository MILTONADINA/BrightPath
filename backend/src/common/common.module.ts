import { Module, Global } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_FILTER, DiscoveryModule } from '@nestjs/core';
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from './health.controller';
import { cronAuthenticationHealth } from './cron-authentication-health.helper';
import { HealthAdminController } from './health-admin.controller';
import { HealthAdminChecksController } from './health-admin-checks.controller';
import { SentryService } from './monitoring/sentry.service';
import { SentryContextInterceptor } from './monitoring/sentry-context.interceptor';
import { EncryptionService } from './encryption.service';
import { ApiDtoErrorsContractController } from './validation/api-dto-errors-contract.controller';
import { ApiDtoErrorsContractService } from './validation/api-dto-errors-contract.service';
import { WorkflowTransitionService } from './workflow-contract/workflow-transition.service';
import {
  EnumerationSignalFilter,
  EnumerationSignalInterceptor,
} from './security-signals/enumeration-signal.interceptor';

@Global()
@Module({
  imports: [DiscoveryModule],
  controllers: [
    HealthController,
    HealthAdminController,
    HealthAdminChecksController,
    ApiDtoErrorsContractController,
  ],
  providers: [
    {
      provide: CRON_AUTHENTICATION_HEALTH,
      useValue: cronAuthenticationHealth,
    },
    SentryService,
    ApiDtoErrorsContractService,
    EncryptionService,
    WorkflowTransitionService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    {
      // Sets the Sentry user/tenant scope per authenticated request so 500s
      // forwarded by HttpExceptionFilter are attributable, not anonymous.
      provide: APP_INTERCEPTOR,
      useClass: SentryContextInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    // Nest selects one filter, in reverse registration order. Keep the
    // HttpException observer after the catch-all in this same module: a root
    // registration is shadowed by imported CommonModule's catch-all.
    EnumerationSignalInterceptor,
    { provide: APP_FILTER, useClass: EnumerationSignalFilter },
  ],
  exports: [
    SentryService,
    EncryptionService,
    WorkflowTransitionService,
    EnumerationSignalInterceptor,
  ],
})
export class CommonModule {}
