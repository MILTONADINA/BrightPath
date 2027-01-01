/**
 * Feature 31 US-31.8: admits a release route only to a person whose stored
 * school grant holds the capability, with the session's second factor read now.
 * No role label is read and a support session is refused. Runs before the
 * idempotency replay, so a stored answer passes it too.
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { loadSessionElevation } from '../../../auth/mfa-session-proof.helper';
import { requestAuthorizationSnapshot } from '../../../auth/request-authorization-snapshot.helper';
import { schoolsHolding } from '../../../auth/role-grants/school-capability-schools.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../../../common/request-identity';
import { PrismaService } from '../../../prisma/prisma.service';

export const REPORT_CARD_RELEASE_CAPABILITY =
  'record-boundaries.report-card.release';

export interface ReleaseRequest {
  headers?: Record<string, string | string[] | undefined>;
  user?: { sub?: string | null; sessionId?: string | null };
  params?: { id?: string };
  body?: { term_id?: unknown; class_section_id?: unknown };
  query?: { term_id?: unknown; class_section_id?: unknown };
  releaseAccess?: ReleaseAccess;
}

export interface ReleaseAccess {
  tenantId: string;
  actorId: string;
  sessionId: string | null;
  schools: string[];
  /** The school of the run or draft named, found among the held ones. */
  organizationId: string;
}

@Injectable()
export class ReportCardReleaseGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ReleaseRequest>();
    try {
      const actorId = requestGrantPrincipalId(request);
      const tenantId = requestTenantId(request);
      const sessionId = request.user?.sessionId ?? null;
      const proof = await loadSessionElevation(this.prisma, actorId, sessionId);
      const held = await schoolsHolding(
        tenantId,
        actorId,
        REPORT_CARD_RELEASE_CAPABILITY,
        new Date(),
        this.prisma,
        proof !== null,
      );
      const schools = await this.acting(request, held);
      if (schools.length === 0)
        throw new ForbiddenException({ code: 'OPERATION.NOT_PERMITTED' });
      const organizationId = await this.schoolOf(request, tenantId, schools);
      request.releaseAccess = {
        tenantId,
        actorId,
        sessionId,
        schools,
        organizationId,
      };
      return true;
    } catch (error) {
      if (typeof error === 'object' && error !== null)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }

  /**
   * AC-31.8-9: the school header, which only narrows the held schools; else the
   * only held school; else the session's single school. None of these: none.
   */
  private async acting(
    request: ReleaseRequest,
    held: string[],
  ): Promise<string[]> {
    const named =
      request.headers?.['x-organization-id'] ??
      request.headers?.['x-school-id'];
    if (named === undefined && held.length < 2) return held;
    const school =
      named ??
      (await requestAuthorizationSnapshot(this.prisma, request))?.leafSchoolId;
    return held.filter((id) => id === school);
  }

  /** No school is taken from the request: the record decides it. */
  private async schoolOf(
    request: ReleaseRequest,
    tenantId: string,
    schools: string[],
  ): Promise<string> {
    const within = {
      tenant_id: tenantId,
      organization_id: { in: schools },
    };
    const id = request.params?.id;
    const source = request.body?.term_id ? request.body : request.query;
    const term = source?.term_id;
    const section = source?.class_section_id;
    let row: { organization_id: string } | null = null;
    if (id !== undefined) {
      if (isUUID(id))
        row = await this.prisma.report_card_releases.findFirst({
          where: { ...within, id },
          select: { organization_id: true },
        });
    } else if (term === undefined && section === undefined) {
      return ''; // The list of runs names none.
    } else if (isUUID(term) && isUUID(section)) {
      row = await this.prisma.report_card_issues.findFirst({
        where: {
          ...within,
          term_id: term as string,
          class_section_id: section as string,
        },
        select: { organization_id: true },
      });
    }
    if (!row)
      throw new NotFoundException({ code: 'REPORT_CARD_RUN_NOT_FOUND' });
    return row.organization_id;
  }
}
