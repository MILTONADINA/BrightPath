/**
 * Round 1b AE-02 / INV-SEC-124: counts a principal's not-found and forbidden
 * answers on id-addressed reads across every route, on the shared durable
 * counter store, and writes ONE operator-readable security event
 * (`enumeration_suspected`, server-authoritative, tenant-scoped) when the
 * threshold is crossed in a ROLLING 60 s (two overlapping buckets, so a burst
 * split across a boundary is still seen). It observes only: the original error is
 * always rethrown unchanged, and a counter or write failure is logged by name
 * and never changes the caller's answer.
 */
import {
  HttpException,
  Catch,
  Optional,
  type ArgumentsHost,
  type ExceptionFilter,
  Injectable,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import {
  InjectThrottlerStorage,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { catchError, from, type Observable, switchMap, throwError } from 'rxjs';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { SentryService } from '../monitoring/sentry.service';
import { rollingHit } from '../session-custody/rolling-counter.helper';
import {
  ENUMERATION_EVENT_TYPE,
  ENUMERATION_MISS_THRESHOLD,
  ENUMERATION_THROTTLER,
  ENUMERATION_WINDOW_MS,
  enumerationPrincipal,
  isEnumerationMissStatus,
  isIdAddressedRead,
} from './enumeration-signal.helper';
import {
  PrincipalBudgetException,
  recordPrincipalBudgetRefusal,
} from './principal-budget-signal.helper';
import { principalAggregateBudget } from '../guards/throttler-tiers.helper';

type ObservedRequest = Parameters<typeof isIdAddressedRead>[0] &
  Parameters<typeof enumerationPrincipal>[0];

@Injectable()
export class EnumerationSignalInterceptor implements NestInterceptor {
  private readonly logger = new Logger(EnumerationSignalInterceptor.name);
  private readonly observed = new WeakSet<object>();

  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
    private readonly prisma: PrismaService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<ObservedRequest>();
    if (!isIdAddressedRead(req)) return next.handle();
    return next.handle().pipe(
      catchError((error: unknown) => {
        const miss =
          error instanceof HttpException &&
          isEnumerationMissStatus(error.getStatus());
        // Awaited before the original error continues: on a serverless host
        // work left running after the response may never finish. observe()
        // never throws, so the caller's answer is unchanged.
        return (
          miss ? from(this.observeException(req, error)) : from([undefined])
        ).pipe(switchMap(() => throwError(() => error)));
      }),
    );
  }

  /** Shared with the exception filter: guards execute before interceptors. */
  async observeException(req: ObservedRequest, error: unknown): Promise<void> {
    if (error instanceof PrincipalBudgetException) {
      try {
        await recordPrincipalBudgetRefusal(
          { storage: this.storage, prisma: this.prisma },
          req,
          principalAggregateBudget(process.env),
        );
      } catch {
        this.logger.warn('principal budget signal could not be recorded');
      }
      return;
    }
    if (
      !(error instanceof HttpException) ||
      !isEnumerationMissStatus(error.getStatus()) ||
      !isIdAddressedRead(req) ||
      this.observed.has(req)
    )
      return;
    this.observed.add(req);
    await this.observe(req);
  }

  private async observe(req: ObservedRequest): Promise<void> {
    const principal = enumerationPrincipal(req);
    if (principal === null) return;
    try {
      const key = createHash('sha256')
        .update(`enumeration-${principal.sub}`)
        .digest('hex');
      // Rolling count over two aligned buckets (current plus the previous one
      // weighted by how much of it still lies inside the last 60 s), so 29
      // misses on each side of a bucket boundary are 58 in about two seconds,
      // not two harmless fixed-window counts.
      const hit = await rollingHit(
        this.storage,
        key,
        ENUMERATION_WINDOW_MS,
        ENUMERATION_THROTTLER,
      );
      const rolling = hit.current + hit.previous * (1 - hit.elapsed);
      if (rolling < ENUMERATION_MISS_THRESHOLD) return;
      // One event per bucket: the first crossing writes, the rest only count.
      const fired = await this.storage.increment(
        `${key}:fired`,
        ENUMERATION_WINDOW_MS,
        1,
        ENUMERATION_WINDOW_MS,
        ENUMERATION_THROTTLER,
      );
      if (fired.totalHits !== 1) return;
      const template =
        typeof req.route?.path === 'string' ? req.route.path : 'unrouted';
      await this.prisma.security_audit_events.create({
        data: {
          tenant_id: principal.tenantId,
          user_id: principal.sub,
          event_type: ENUMERATION_EVENT_TYPE,
          severity: 'high',
          description: `One principal produced ${ENUMERATION_MISS_THRESHOLD} not-found or forbidden answers on id-addressed reads within ${ENUMERATION_WINDOW_MS / 1000} seconds.`,
          metadata: {
            threshold: ENUMERATION_MISS_THRESHOLD,
            window_seconds: ENUMERATION_WINDOW_MS / 1000,
            last_route: template.slice(0, 120),
          },
          assertion_class: 'SERVER_AUTHORITATIVE',
        },
      });
    } catch {
      this.logger.warn('enumeration signal could not be recorded');
    }
  }
}

/** Observe guard refusals before delegating the unchanged canonical envelope. */
@Catch(HttpException)
export class EnumerationSignalFilter implements ExceptionFilter {
  constructor(
    private readonly signal: EnumerationSignalInterceptor,
    @Optional() private readonly sentry?: SentryService,
  ) {}

  async catch(error: HttpException, host: ArgumentsHost): Promise<void> {
    await this.signal.observeException(
      host.switchToHttp().getRequest<ObservedRequest>(),
      error,
    );
    new HttpExceptionFilter(this.sentry).catch(error, host);
  }
}
