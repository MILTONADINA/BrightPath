import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  ReportCardEmailService,
  SendReportCardResult,
} from './report-card-email.service';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { reportCardReplayView } from './report-card-email-replay-view.helper';
import { SendReportCardDto } from './dto/send-report-card.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AdmitsSchoolGrant,
  isAdmittedBySchoolGrant,
} from '../auth/role-grants/school-grant-door.helper';
import {
  CommCapabilityRouteGuard,
  commGrantOrganizationId,
  RequireCommCapability,
} from '../communication/comm-send-permission.guard';

/**
 * Emails a rendered report-card PDF to a recipient. Tenant comes from the JWT
 * inside the service; only staff who can create notifications may send.
 */
@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardEmailController {
  constructor(private readonly service: ReportCardEmailService) {}

  @Post('send-report-card')
  @HttpCode(HttpStatus.OK)
  @ReplayedThrough(reportCardReplayView)
  // Each call renders a PDF AND sends an email (CPU + send cost): cap to 5/min
  // per caller on top of the global limit. Keyed to the configured 'long'
  // throttler ('default' would be inert since it is not configured).
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({ summary: 'Render and email a student report card as PDF' })
  // FR-024: emailing a report card is a send step; a role label is not enough.
  @UseGuards(CommCapabilityRouteGuard)
  @RequireCommCapability('communication.message.send')
  @AdmitsSchoolGrant('communication.message.send')
  send(
    @Body() dto: SendReportCardDto,
    @Req() req: AuthenticatedRequest & RoleScopedRequest,
  ): Promise<SendReportCardResult> {
    return this.service.send(
      req.user.sub,
      dto,
      req.authorizedRoles ?? req.userRoles ?? [],
      {
        schoolId: commGrantOrganizationId(req.organizationScope),
        byNamedGrant: isAdmittedBySchoolGrant(req),
        sessionId: req.user.sessionId ?? null,
      },
    );
  }
}
