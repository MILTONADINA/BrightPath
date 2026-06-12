import {
  Controller,
  Get,
  Query,
  Sse,
  UnauthorizedException,
  UseGuards,
  Logger,
  Req,
} from '@nestjs/common';
import { Observable, merge, interval } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request } from 'express';
import { randomUUID } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EventsService } from './events.service';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import * as jwt from 'jsonwebtoken';

/**
 * SSE Gateway Controller
 *
 * Provides a Server-Sent Events endpoint for real-time event streaming
 * to authenticated portal users. Uses query-param JWT authentication
 * because the browser EventSource API does not support custom headers.
 *
 * Endpoint: GET /api/v1/events/stream?token=<jwt>
 */
@ApiTags('Events')
@Controller('events')
export class EventsGateway {
  private readonly logger = new Logger(EventsGateway.name);

  constructor(
    private readonly eventsService: EventsService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * SSE stream endpoint.
   *
   * Authentication is handled manually via query param because EventSource
   * does not support Authorization headers. The endpoint is marked @Public()
   * to skip the SupabaseGuard (which reads from Authorization header), and
   * we validate the JWT ourselves.
   */
  @Public()
  @SkipSubscription()
  @Get('stream')
  @Sse()
  @ApiOperation({ summary: 'SSE event stream for real-time portal updates' })
  @ApiQuery({
    name: 'token',
    required: true,
    description: 'JWT access token (Supabase)',
  })
  async stream(
    @Query('token') token: string,
    @Req() req: Request,
  ): Promise<Observable<MessageEvent>> {
    // Validate the JWT token manually
    if (!token) {
      throw new UnauthorizedException('Missing token query parameter');
    }

    const secret = this.configService.get<string>('SUPABASE_JWT_SECRET');
    if (!secret) {
      throw new UnauthorizedException(
        'Server misconfigured: missing JWT secret',
      );
    }

    // R4-17: this @Public() endpoint verifies the JWT by hand, so it must
    // mirror EVERY claim check the canonical SupabaseStrategy enforces — not
    // just the signature. Supabase access tokens carry audience "authenticated"
    // and issuer "<project-url>/auth/v1"; verifying both rejects tokens minted
    // for a different audience or a DIFFERENT Supabase project that happens to
    // share the same HS256 secret (the SEC-5 cross-project-secret hole). The
    // issuer URL is a hard requirement — fail closed if it is missing rather
    // than silently dropping the check on a live tenant-scoped event feed.
    const supabaseUrl =
      this.configService.get<string>('SUPABASE_URL') ||
      this.configService.get<string>('VITE_SUPABASE_URL');
    if (!supabaseUrl) {
      throw new UnauthorizedException(
        'Server misconfigured: missing Supabase URL (JWT issuer)',
      );
    }
    const issuer = `${supabaseUrl.replace(/\/$/, '')}/auth/v1`;

    let payload: Record<string, unknown>;
    try {
      payload = jwt.verify(token, secret, {
        algorithms: ['HS256'],
        audience: 'authenticated',
        issuer,
      }) as Record<string, unknown>;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    const userId = payload.sub as string;
    if (!userId) {
      throw new UnauthorizedException('Token missing sub claim');
    }

    // Only fully-authenticated users may open a stream. Anonymous Supabase
    // tokens carry role "anon" and must be rejected here, mirroring
    // SupabaseStrategy.validate so the @Public() path cannot accept a
    // weaker-scoped token than the rest of the API.
    if (payload.role !== 'authenticated') {
      throw new UnauthorizedException('Token is not authenticated');
    }

    // Look up tenant_id from profiles
    let tenantId: string | null = null;
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      tenantId = profile?.tenant_id ?? null;
    } catch (error) {
      this.logger.warn(
        `Profile lookup failed for SSE user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    if (!tenantId) {
      throw new UnauthorizedException('User has no tenant association');
    }

    const clientId = randomUUID();
    this.logger.log(
      `SSE connection established: client=${clientId} user=${userId} tenant=${tenantId}`,
    );

    // Subscribe to tenant-scoped events
    const events$ = this.eventsService.subscribe(clientId, userId, tenantId);

    // Heartbeat every 30 seconds to keep the connection alive through proxies/LBs
    const heartbeat$ = interval(30_000).pipe(
      map(
        () =>
          ({
            data: JSON.stringify({
              type: 'heartbeat',
              timestamp: new Date().toISOString(),
            }),
          }) as MessageEvent,
      ),
    );

    // Clean up when the client disconnects
    req.on('close', () => {
      this.eventsService.unsubscribe(clientId);
      this.logger.log(`SSE connection closed: client=${clientId}`);
    });

    return merge(events$, heartbeat$);
  }

  /**
   * Health/stats endpoint for the SSE service.
   * Restricted to ADMIN and PLATFORM_ADMIN roles.
   *
   * R5-17: SupabaseGuard + RolesGuard are NOT global on this controller
   * (app.module only registers ThrottlerGuard + SubscriptionGuard as
   * APP_GUARD), and the sibling `stream` route is @Public(). Without an
   * explicit @UseGuards here, the @Roles(...) below is pure metadata that
   * nothing reads, leaving this "admin only" route reachable with no auth and
   * no role check (fail-open BFLA). Bind the guards at the method level so
   * SupabaseGuard authenticates the bearer token and RolesGuard enforces the
   * declared roles — without disturbing the @Public() SSE `stream` path above.
   */
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.PLATFORM_ADMIN)
  @SkipSubscription()
  @Get('stats')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get SSE connection statistics (admin only)' })
  getStats() {
    return {
      connectedClients: this.eventsService.getClientCount(),
    };
  }
}
