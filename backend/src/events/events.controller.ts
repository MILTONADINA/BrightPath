import {
  Controller,
  Get,
  Query,
  Sse,
  UseGuards,
  Logger,
  Req,
} from '@nestjs/common';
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
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import {
  authenticateSsePrincipal,
  createSseAccessPolicies,
  enforceSseAccessPolicies,
  SseAccessPolicy,
} from './events-sse-auth.helper';
import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';

/** Authenticated Server-Sent Events transport for portal users. */
@ApiTags('Events')
@Controller('events')
export class EventsGateway {
  private readonly logger = new Logger(EventsGateway.name);

  private readonly policyGuards: ReadonlyArray<SseAccessPolicy>;

  constructor(
    private readonly eventsService: EventsService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly principalValidator: SupabaseStrategy,
    cache: CacheService,
  ) {
    this.policyGuards = createSseAccessPolicies(prisma, cache);
  }

  /** EventSource cannot set auth headers, so this route verifies its query JWT. */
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
    const { principal, tenantId, userId } = await authenticateSsePrincipal(
      token,
      this.configService,
      this.principalValidator,
    );

    await this.enforceGlobalAccessPolicies(token);

    if (connection.disconnected) return EMPTY;

    const clientId = randomUUID();
    connection.attach(clientId);
    this.logger.log(
      `SSE connection established: client=${clientId} user=${userId} tenant=${tenantId}`,
    );

    const events$ = this.eventsService.subscribe(
      clientId,
      userId,
      tenantId,
      principal.sessionId ?? userId,
    );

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

  /** Platform-only connection statistics. */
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

  private async enforceGlobalAccessPolicies(token: string): Promise<void> {
    await enforceSseAccessPolicies(token, this.policyGuards);
  }
}
