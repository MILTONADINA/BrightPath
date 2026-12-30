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

/** Sets placeholder settings and returns the step that puts the old ones back. */
export function withPlaceholders(
  values: Readonly<Record<string, string>>,
): () => void {
  const previous = Object.keys(values).map(
    (name) => [name, process.env[name]] as const,
  );
  Object.assign(process.env, values);
  return () => {
    for (const [name, value] of previous)
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  };
}

/** The one setting a real provider demands at construction. Not a secret. */
export const withBootPlaceholders = (): (() => void) =>
  withPlaceholders({ ENCRYPTION_KEY: 'x'.repeat(32) });

/** What AppModule's configuration check requires to load. Placeholders only:
 * loopback addresses that nothing connects to, and no secret. */
export const APP_BOOT_PLACEHOLDERS: Readonly<Record<string, string>> = {
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test',
  SUPABASE_URL: 'http://127.0.0.1:1',
  SUPABASE_SERVICE_ROLE_KEY: 'x'.repeat(32),
  EVENT_FEED_CURSOR_SECRET: 'x'.repeat(32),
  ENCRYPTION_KEY: 'x'.repeat(32),
  FRONTEND_URL: 'http://127.0.0.1:1',
};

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
