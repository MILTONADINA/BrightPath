import {
  Controller,
  Get,
  Logger,
  Optional,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { uxJourneysViewerOf } from './ux-journeys-actor.helper';
import {
  UxJourneysCapabilitiesQueryDto,
  UxJourneysCapabilityProjectionDto,
} from './dto/ux-journeys-capabilities.dto';
import {
  UxJourneysCapabilitiesService,
  type ProjectionViewer,
} from './ux-journeys-capabilities.service';

@ApiTags('Capabilities')
@ApiBearerAuth('supabase-jwt')
@Controller('me')
@UseGuards(SupabaseGuard, RolesGuard)
export class UxJourneysCapabilitiesController {
  private readonly logger = new Logger(UxJourneysCapabilitiesController.name);

  constructor(
    private readonly capabilities: UxJourneysCapabilitiesService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  @Get('capabilities')
  // Every authenticated principal may read its OWN projection; the answer is
  // derived from the signed profile and live grants, never from a role label.
  // A principal with no tenant reads the PLATFORM-scope projection (feature-30
  // line 153): no tenant is required to learn one's own authority.
  @SkipRoles()
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary:
      "Current principal's admitted operations for one surface, with release state and reason code",
  })
  @ApiOkResponse({ type: UxJourneysCapabilityProjectionDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async project(
    @Query() query: UxJourneysCapabilitiesQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UxJourneysCapabilityProjectionDto> {
    const { tenantId, userId } = uxJourneysViewerOf(req);
    const viewer = await this.viewerOf(req, tenantId);
    if (viewer)
      return this.capabilities.project(tenantId, userId, query, null, viewer);
    const school = await this.actingSchool(req);
    // FR-009d: the owner's operations are for the owner's own session alone.
    if (tenantId && !isImpersonatedRequest(req))
      return this.capabilities.project(tenantId, userId, query, school, {
        ownSession: true,
        ...((await this.elevated(req, tenantId, userId)) && { elevated: true }),
      });
    return school
      ? this.capabilities.project(tenantId, userId, query, school)
      : this.capabilities.project(tenantId, userId, query);
  }

  private async elevated(
    req: AuthenticatedRequest,
    tenantId: string,
    userId: string,
  ): Promise<boolean> {
    if (!this.prisma) return false;
    try {
      const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
      return (
        snapshot?.assurance === 'aal2' &&
        !snapshot.revoked &&
        snapshot.subjectId === userId &&
        snapshot.tenantId === tenantId
      );
    } catch {
      this.logger.warn('projection_assurance_unavailable_total');
      return false;
    }
  }

  /**
   * FR-009b/c: a support session is marked. For a tenant-less caller, the role
   * rows of this request's own snapshot, the ones RolesGuard reads; a snapshot
   * that cannot be taken gives no rows, so a role-ruled id is withheld.
   */
  private async viewerOf(
    req: AuthenticatedRequest,
    tenantId: string | null,
  ): Promise<ProjectionViewer | undefined> {
    if (isImpersonatedRequest(req)) return { impersonated: true };
    if (tenantId !== null || !this.prisma) return undefined;
    try {
      const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
      return { roleRows: snapshot?.roleRows ?? [] };
    } catch {
      this.logger.warn('projection_role_rows_unavailable_total');
      return { roleRows: [] };
    }
  }

  /**
   * FR-009a: the session's leaf school, from the request snapshot. None for an
   * impersonated session or a tenant-less principal. A snapshot that cannot be
   * taken answers none, so no named capability is shown.
   */
  private async actingSchool(
    req: AuthenticatedRequest,
  ): Promise<string | null> {
    if (!this.prisma || !req.user?.tenant_id || isImpersonatedRequest(req))
      return null;
    try {
      const snapshot = await requestAuthorizationSnapshot(this.prisma, req);
      return snapshot?.leafSchoolId ?? null;
    } catch {
      this.logger.warn('projection_acting_school_unavailable_total');
      return null;
    }
  }
}
