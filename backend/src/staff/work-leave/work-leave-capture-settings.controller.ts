import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../../audit/audit.service';
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CaptureSettingDto,
  CaptureSettingsDto,
  ChangeCaptureSettingDto,
} from './dto/work-leave-capture-settings.dto';
import {
  CAPTURE_SETTING_CHANNELS,
  changeCaptureSetting,
  readCaptureSettings,
  type CaptureSettingChannel,
} from './work-leave-capture-settings.helper';

const CAPABILITY = 'employment.capture.configure';
const schoolsOf = (req: RoleScopedRequest) =>
  req.organizationScope?.organizationIds ?? [];
const actorOf = (req: RoleScopedRequest) => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  actorUserId: requireActorId(req.user?.sub),
});

/**
 * J172. No role is declared, so the role door refuses everyone and only the
 * stored named grant (with a second factor) admits.
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiNotFoundResponse()
@ApiBadRequestResponse()
@Controller('staff/capture-settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class WorkLeaveCaptureSettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get(':organizationId')
  @AdmitsSchoolGrant(CAPABILITY)
  @ApiOperation({ summary: 'Capture settings of one school' })
  @ApiOkResponse({ type: CaptureSettingsDto })
  read(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return readCaptureSettings(
      { prisma: this.prisma, audit: this.audit },
      actorOf(req),
      schoolsOf(req),
      organizationId,
    );
  }

  @Put(':organizationId/:channel')
  @AdmitsSchoolGrant(CAPABILITY)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Switch one capture channel on or off' })
  @ApiParam({ name: 'channel', enum: CAPTURE_SETTING_CHANNELS })
  @ApiOkResponse({ type: CaptureSettingDto })
  @ApiConflictResponse()
  change(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('channel', new ParseEnumPipe(CAPTURE_SETTING_CHANNELS))
    channel: CaptureSettingChannel,
    @Body() body: ChangeCaptureSettingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return changeCaptureSetting(
      { prisma: this.prisma, audit: this.audit },
      actorOf(req),
      schoolsOf(req),
      organizationId,
      channel,
      body,
    );
  }
}
