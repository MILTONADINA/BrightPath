import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

/**
 * JWT Authentication Strategy for Supabase
 *
 * Validates JWT tokens issued by Supabase Auth.
 * The JWT secret is found in your Supabase project settings:
 * Settings > API > JWT Secret
 *
 * Required environment variable:
 * - SUPABASE_JWT_SECRET: The JWT secret from Supabase project settings
 */
@Injectable()
export class SupabaseStrategy extends PassportStrategy(Strategy) {
  constructor() {
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;

    if (!jwtSecret && process.env.NODE_ENV === 'production') {
      throw new Error(
        'SUPABASE_JWT_SECRET is required in production. ' +
          'Find it in Supabase Dashboard: Settings > API > JWT Secret',
      );
    }

    if (!jwtSecret) {
      console.warn(
        '[Auth] SUPABASE_JWT_SECRET not set! ' +
          'Find it in Supabase Dashboard: Settings > API > JWT Secret',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret || 'dev-only-insecure-fallback',
    });
  }

  /**
   * Validate the JWT payload and return user info
   * The payload contains Supabase user data including:
   * - sub: User ID (UUID)
   * - email: User's email
   * - role: User's Supabase role (authenticated, anon)
   * - app_metadata: Custom app metadata
   * - user_metadata: User profile metadata
   */
  validate(payload: Record<string, unknown>) {
    // Ensure the token has a subject (user ID)
    if (!payload.sub) {
      throw new UnauthorizedException('Invalid token: missing user ID');
    }

    // Return user context for use in controllers via @Request() decorator
    return {
      sub: payload.sub as string,
      userId: payload.sub as string,
      email: payload.email as string,
      role: payload.role as string,
      appMetadata: payload.app_metadata,
      userMetadata: payload.user_metadata,
    };
  }
}
