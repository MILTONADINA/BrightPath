import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from '../audit/audit.module';
import { CacheModule } from '../cache/cache.module';
import { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { CommonModule } from '../common/common.module';
import { throttlerTiers } from '../common/guards/throttler-tiers.helper';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseModule } from '../supabase/supabase.module';

/** A placeholder for the one setting a real provider demands at construction.
 * It is not a secret; the previous value is put back afterwards. */
export function withBootPlaceholders(): () => void {
  const previous = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = 'x'.repeat(32);
  return () => {
    if (previous === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = previous;
  };
}

/** The real @Global modules AppModule supplies to PlatformModule's graph. */
export const APP_GLOBALS = [
  ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
  ThrottlerModule.forRootAsync({
    inject: [PrismaService],
    useFactory: (prisma: PrismaService) => ({
      throttlers: throttlerTiers(process.env),
      storage: new PostgresThrottlerStorage(prisma),
    }),
  }),
  PrismaModule,
  CommonModule,
  SupabaseModule,
  CacheModule,
  AuditModule,
];
