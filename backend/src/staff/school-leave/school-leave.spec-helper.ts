import { Global, Module, type ModuleMetadata } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditService } from '../../audit/audit.service';
import { EncryptionService } from '../../common/encryption.service';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';

/** The application's global providers, over the given database double. */
export function leaveGlobals(
  db: unknown,
): NonNullable<ModuleMetadata['imports']>[number] {
  @Global()
  @Module({
    providers: [
      { provide: PrismaService, useValue: db },
      {
        provide: AuditService,
        useValue: { logAwait: () => Promise.resolve() },
      },
      { provide: SupabaseService, useValue: {} },
      { provide: EncryptionService, useValue: {} },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
    exports: [PrismaService, AuditService, SupabaseService, EncryptionService],
  })
  class LeaveGlobalsModule {}
  return LeaveGlobalsModule;
}
