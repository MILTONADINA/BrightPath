import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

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
  private readonly logger = new Logger(SupabaseStrategy.name);

  constructor(private readonly prisma: PrismaService) {
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;

    if (!jwtSecret) {
      throw new UnauthorizedException(
        'SUPABASE_JWT_SECRET environment variable is required. ' +
          'Find it in Supabase Dashboard: Settings > API > JWT Secret',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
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
  async validate(payload: Record<string, unknown>) {
    // Ensure the token has a subject (user ID)
    if (!payload.sub) {
      this.logger.warn('JWT validation failed: token missing sub claim');
      throw new UnauthorizedException('Invalid token: missing user ID');
    }

    // Look up tenant_id from profiles table
    const userId = payload.sub as string;
    let tenant_id: string | null = null;
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      tenant_id = profile?.tenant_id ?? null;
    } catch {
      // Profile lookup failed — continue without tenant_id
      this.logger.warn(`Profile lookup failed for user ${userId}`);
    }

    // Return user context for use in controllers via @Request() decorator
    return {
      sub: userId,
      userId,
      email: payload.email as string,
      role: payload.role as string,
      tenant_id,
      appMetadata: payload.app_metadata,
      userMetadata: payload.user_metadata,
    };
  }
}
