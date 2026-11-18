import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import {
  categoryOfRoute,
  COUNSELING_AUDIT_PURPOSE,
  counselingAuditFact,
} from './counseling-audit-fact.helper';

/**
 * Audits every 403 on a counseling route (FR-008), including RolesGuard role
 * denials that CounselingProfileGuard never sees. Applied per counseling
 * controller only; the shared RolesGuard and the global filter are unchanged.
 *
 * The audit fact (FR-008) carries the partition (category, from the route
 * template), the scope class, the purpose (the role gate: no capability was
 * evaluated) and the operation as the HTTP method plus the route template (`req.route.path`, with `:param` placeholders, never
 * the concrete ids). No body, query, params values, note text or learner data
 * is read or logged. Without a verified tenant and actor the denial cannot be
 * attributed, so it is logged without identifiers and not written to the audit
 * trail. The response is produced by the global HttpExceptionFilter unchanged.
 */
@Catch(ForbiddenException)
export class CounselingDenialAuditFilter implements ExceptionFilter {
  private readonly logger = new Logger(CounselingDenialAuditFilter.name);
  private readonly envelope = new HttpExceptionFilter();

  constructor(private readonly audit: AuditService) {}

  catch(exception: ForbiddenException, host: ArgumentsHost): void {
    const req = host.switchToHttp().getRequest<Request>();
    const tenantId = req.user?.tenant_id;
    const actorId = req.user?.sub;
    if (tenantId && actorId) {
      this.audit.log({
        tenantId,
        userId: actorId,
        action: 'READ',
        resourceType: 'CounselingOperation',
        changes: counselingAuditFact({
          category: categoryOfRoute(templateOf(req)),
          scope: 'role_denied',
          purpose: COUNSELING_AUDIT_PURPOSE.ROLE_GATE,
          operation: `${req.method} ${templateOf(req)}`,
        }),
      });
    } else {
      this.logger.warn('Counseling role denial without verified identity');
    }
    this.envelope.catch(exception, host);
  }
}

function templateOf(req: Request): string {
  const route = (req as Request & { route?: { path?: unknown } }).route;
  return typeof route?.path === 'string' ? route.path : 'unmatched';
}
