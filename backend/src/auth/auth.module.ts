import { Module, Global } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SupabaseStrategy } from './supabase.strategy';
import { createClient } from '@supabase/supabase-js';

@Global()
@Module({
  imports: [PassportModule],
  providers: [
    SupabaseStrategy,
    {
      provide: 'SUPABASE_CLIENT',
      useFactory: () => {
        return createClient(
          process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
          process.env.SUPABASE_SERVICE_ROLE_KEY || '',
        );
      },
    },
  ],
  exports: [SupabaseStrategy, PassportModule, 'SUPABASE_CLIENT'],
})
export class AuthModule {}
