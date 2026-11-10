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

interface DenialRequest extends Request {
  user?: { sub?: string; tenant_id?: string };
}

/**
 * Audits every 403 on a counseling route (FR-008), including RolesGuard role
 * denials that CounselingProfileGuard never sees. Applied per counseling
 * controller only; the shared RolesGuard and the global filter are unchanged.
 *
 * The audit fact carries the scope class and the operation as the HTTP method
 * plus the route template (`req.route.path`, with `:param` placeholders, never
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
    const req = host.switchToHttp().getRequest<DenialRequest>();
    const tenantId = req.user?.tenant_id;
    const actorId = req.user?.sub;
    if (tenantId && actorId) {
      this.audit.log({
        tenantId,
        userId: actorId,
        action: 'READ',
        resourceType: 'CounselingOperation',
        changes: { scope: 'role_denied', operation: operationOf(req) },
      });
    } else {
      this.logger.warn('Counseling role denial without verified identity');
    }
    this.envelope.catch(exception, host);
  }
}

function operationOf(req: DenialRequest): string {
  const route = (req as Request & { route?: { path?: unknown } }).route;
  const template = typeof route?.path === 'string' ? route.path : 'unmatched';
  return `${req.method} ${template}`;
}
