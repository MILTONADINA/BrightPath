import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { resolveSupabaseInternalUrl } from '../config/supabase-internal-url.config';

/**
 * Supabase Service
 * Provides a centralized Supabase client for backend services
 */
@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private client!: SupabaseClient;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const supabaseUrl =
      this.configService.get<string>('SUPABASE_URL') ||
      this.configService.get<string>('VITE_SUPABASE_URL') ||
      'http://127.0.0.1:54321';

    // Self-host: PostgREST is not on the public origin, so server-side REST
    // calls may use SUPABASE_INTERNAL_URL. Unset falls back to supabaseUrl.
    const restUrl =
      resolveSupabaseInternalUrl(
        this.configService.get<string>('SUPABASE_INTERNAL_URL'),
      ) ?? supabaseUrl;

    const supabaseKey =
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
      this.configService.get<string>('VITE_SUPABASE_ANON_KEY') ||
      '';

    if (!supabaseKey) {
      this.logger.warn(
        'Supabase service role key not found - some features may not work',
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- createClient returns SupabaseClient with different type params
    this.client = createClient(restUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    this.logger.log(`Supabase client initialized for: ${restUrl}`);
  }

  /**
   * Get the Supabase client instance
   */
  getClient(): SupabaseClient {
    return this.client;
  }
}
