import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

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
    const supabaseUrl = this.requiredSetting('SUPABASE_URL');
    // Validate both origins; public browser build inputs are never server aliases.
    this.assertUrl('SUPABASE_URL', supabaseUrl);
    const restUrl = this.requiredSetting('SUPABASE_INTERNAL_URL');
    this.assertUrl('SUPABASE_INTERNAL_URL', restUrl);
    const supabaseKey = this.requiredSetting('SUPABASE_SERVICE_ROLE_KEY');

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- createClient returns SupabaseClient with different type params
    this.client = createClient(restUrl, supabaseKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    this.logger.log('Supabase client initialized');
  }

  private requiredSetting(name: string): string {
    const value = this.configService.get<string>(name)?.trim();
    if (!value) throw new Error(`SUPABASE_NOT_CONFIGURED: ${name}`);
    return value;
  }

  private assertUrl(name: string, value: string): void {
    try {
      if (!['http:', 'https:'].includes(new URL(value).protocol))
        throw new Error();
    } catch {
      throw new Error(`${name} must be an http or https URL`);
    }
  }

  /**
   * Get the Supabase client instance
   */
  getClient(): SupabaseClient {
    return this.client;
  }
}
