import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  ParseUUIDPipe,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import {
  ResearchCatalogueActivateDto,
  ResearchCatalogueRevokeDto,
} from './dto/research-catalogue.dto';
import { refuseResearchImpersonation } from '../research-impersonation.helper';
import { ResearchCatalogueApproverPort } from './research-catalogue-approver.port';
import {
  requireCatalogueApprover,
  type CatalogueActor,
} from './research-catalogue.helper';
/** Who is asking; refused before any read while impersonating (FR-025). */
export function catalogueActor(req: RoleScopedRequest): CatalogueActor {
  refuseResearchImpersonation(req, 'research_route');
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId) {
    throw new ForbiddenException('University authorization context is missing');
  }
  return { tenantId, userId, sessionId: req.user.sessionId ?? null };
}

/** A cached POST bypasses the handler, but never this nomination check. */
@Injectable()
export class CatalogueWriteGuard implements CanActivate {
  constructor(private readonly approver: ResearchCatalogueApproverPort) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const actor = catalogueActor(req);
    const organizationId = await new ParseUUIDPipe().transform(
      req.params?.organizationId ?? '',
      { type: 'param' },
    );
    await requireCatalogueApprover(this.approver, { ...actor, organizationId });
    const activationId = req.params?.activationId;
    if (activationId !== undefined)
      await new ParseUUIDPipe().transform(activationId, { type: 'param' });
    // Pipes normally run after the idempotency interceptor reserves its key.
    await new BrightPathValidationPipe().transform(
      context.switchToHttp().getRequest<{ body: unknown }>().body,
      {
        type: 'body',
        metatype:
          activationId === undefined
            ? ResearchCatalogueActivateDto
            : ResearchCatalogueRevokeDto,
      },
    );
    return true;
  }
}
