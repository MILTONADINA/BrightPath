/**
 * Feature 31 AC-31.8-8: report card delivery is the guardian's own answer. On
 * every parent consent route it is refused for anyone but that guardian, a
 * support session included, before anything is written.
 */
import {
  CallHandler,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NestInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Observable } from 'rxjs';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { REPORT_CARD_CONSENT } from '../record-boundaries/report-cards/release/report-card-release.recipients';

interface ConsentRequest {
  user?: {
    sub?: string;
    tenant_id?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
  params: { parentId?: string; consentId?: string };
  /** Read before validation, so every field is unknown. */
  body?: { consentType?: unknown; decisions?: unknown };
}

const namesIt = (entry: unknown) =>
  (entry as { consentType?: unknown } | null | undefined)?.consentType ===
  REPORT_CARD_CONSENT;

@Injectable()
export class ReportCardConsentOwnerInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<ConsentRequest>();
    const { consentId, parentId } = request.params;
    const decisions = request.body?.decisions;
    let owner = parentId;
    let concerned =
      namesIt(request.body) ||
      (Array.isArray(decisions) && decisions.some(namesIt));
    // The answer-by-id route names no type; the stored record does.
    const tenantId = request.user?.tenant_id;
    // A malformed id is left to the route's own 400, never sent to the store.
    if (consentId && isUUID(consentId) && tenantId) {
      const row = await this.prisma.parental_consents.findFirst({
        where: { id: consentId, tenant_id: tenantId },
        select: { consent_type: true, parent_id: true },
      });
      concerned = row?.consent_type === REPORT_CARD_CONSENT;
      owner = row?.parent_id ?? undefined;
    }
    if (
      concerned &&
      (isImpersonatedRequest(request) || request.user?.sub !== owner)
    )
      throw new ForbiddenException({
        code: 'OPERATION.NOT_PERMITTED',
        provenNoEffect: true,
      });
    return next.handle();
  }
}

export const GuardianOwnReportCardConsent = () =>
  UseInterceptors(ReportCardConsentOwnerInterceptor);
