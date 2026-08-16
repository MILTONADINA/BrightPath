import {
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Query,
  Sse,
  UnauthorizedException,
  UseGuards,
  Logger,
  Req,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EMPTY, Observable, merge, interval } from 'rxjs';
import { finalize, map } from 'rxjs/operators';
import { Request } from 'express';
import { randomUUID } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { EventsService } from './events.service';
import { trackSseConnection } from './sse-connection-lifecycle.helper';
import { Public } from '../auth/public.decorator';
import { MustChangePasswordGuard } from '../auth/must-change-password.guard';
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseStrategy } from '../auth/supabase.strategy';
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

  /**
   * R78: the REAL global policy guards (subscription paywall, forced password
   * change, mandatory MFA) — instantiated here so the @Public() SSE stream can
   * run the exact same policy code every REST route runs. All three global
   * APP_GUARDs short-circuit on @Public(), so this live tenant-data feed was
   * exempt from the paywall/temp-credential/MFA blocks. Reusing the guard
   * classes (instead of re-implementing their rules) means the stream can never
   * drift from the canonical policy semantics.
   */
  private readonly policyGuards: ReadonlyArray<
    SubscriptionGuard | MustChangePasswordGuard | MfaPolicyGuard
  >;

  constructor(
    private readonly eventsService: EventsService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly principalValidator: SupabaseStrategy,
    cache: CacheService,
  ) {
    // Same order as the APP_GUARD registration in app.module.ts, so a caller
    // failing several policies sees the same error the REST API would return.
    const reflector = new Reflector();
    this.policyGuards = [
      new SubscriptionGuard(reflector, prisma, cache),
      new MustChangePasswordGuard(reflector, prisma),
      new MfaPolicyGuard(reflector, prisma),
    ];
  }

  /**
   * SSE stream endpoint.
   *
   * Authentication is handled manually via query param because EventSource
   * does not support Authorization headers. The endpoint is marked @Public()
   * to skip the SupabaseGuard (which reads from Authorization header), and
   * we validate the JWT ourselves — INCLUDING the global access policies
   * (subscription paywall, forced password change, mandatory MFA) that
   * @Public() would otherwise exempt (see enforceGlobalAccessPolicies).
   */
  @Public()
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
    const connection = trackSseConnection(req, (clientId) => {
      this.eventsService.unsubscribe(clientId);
      this.logger.log(`SSE connection closed: client=${clientId}`);
    });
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

    // Signature verification alone does not establish that this principal may
    // still use the token. Reuse the canonical REST validator so account
    // lockout/deprovisioning and per-device/global session revocation cannot be
    // bypassed through this @Public query-token transport.
    const principal = await this.principalValidator.validate(payload);

    // R78: apply the same global access policies every REST route gets. A
    // principal holding an unrotated temp credential, missing their tenant's
    // mandatory MFA, or belonging to a delinquent tenant is 402/403'd on every
    // other endpoint — the live tenant-data feed must not be the one exception.
    // Throws BEFORE the SSE observable is returned, so the client receives a
    // clean HTTP error response instead of a hanging stream.
    await this.enforceGlobalAccessPolicies(token);

    const tenantId = principal.tenant_id;

    if (!tenantId) {
      throw new UnauthorizedException('User has no tenant association');
    }
    if (connection.disconnected) return EMPTY;

    const clientId = randomUUID();
    connection.attach(clientId);
    this.logger.log(
      `SSE connection established: client=${clientId} user=${userId} tenant=${tenantId}`,
    );

    // Subscribe to tenant-scoped events
    const events$ = this.eventsService.subscribe(
      clientId,
      userId,
      tenantId,
      principal.sessionId ?? userId,
    );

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

    return merge(events$, heartbeat$).pipe(finalize(connection.cleanup));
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
  @Roles(UserRole.PLATFORM_ADMIN)
  @SkipSubscription()
  @Get('stats')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get SSE connection statistics (admin only)' })
  getStats() {
    return {
      connectedClients: this.eventsService.getClientCount(),
    };
  }

  /**
   * Run the real global policy guards against the (already signature-verified)
   * stream token. The guards resolve the principal from a verified Bearer JWT
   * themselves, so the token is handed to them as an Authorization header on a
   * synthetic request — it is never logged. The synthetic handler/class targets
   * carry NO route metadata, so the guards' @Public()/@SkipSubscription()/
   * @AllowPasswordChange()/@AllowWithoutMfa() short-circuits cannot fire and
   * each guard actually evaluates its policy. Each guard throws its own
   * 402 PAYMENT_REQUIRED / 403 FORCE_PASSWORD_CHANGE / 403 MFA_REQUIRED —
   * identical to what the caller would receive from any REST route.
   */
  private async enforceGlobalAccessPolicies(token: string): Promise<void> {
    const bareHandler = () => undefined;
    class SseStreamPolicyTarget {}
    const request = { headers: { authorization: `Bearer ${token}` } };
    const context = {
      getHandler: () => bareHandler,
      getClass: () => SseStreamPolicyTarget,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;

    for (const guard of this.policyGuards) {
      const allowed = await guard.canActivate(context);
      // Defensive: these guards deny by THROWING, but fail closed if one ever
      // returns false instead.
      if (!allowed) {
        throw new ForbiddenException('Access policy denied');
      }
    }
  }
}
