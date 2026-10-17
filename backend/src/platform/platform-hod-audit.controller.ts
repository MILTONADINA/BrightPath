import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PlatformHodAuditService } from './platform-hod-audit.service';
import { AssignHodDto } from './dto/assign-hod.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';

const HOD_AUDIT_ROLES = [
  UserRole.PLATFORM_ADMIN,
  UserRole.ADMIN,
  UserRole.ORG_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
] as const;

/** Platform-admin HOD-audit endpoints: self admin check, departments, orphans. */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformHodAuditController {
  constructor(private readonly service: PlatformHodAuditService) {}

  @Get('check-admin/:userId')
  // @SkipRoles: the platform layout calls this before it knows the caller's
  // role, to decide whether to render the platform admin shell. It only ever
  // reports the CALLER's own status (derived from req.user.sub, not the param).
  @SkipRoles()
  @ApiOperation({ summary: 'Whether the caller holds a platform-admin role' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  checkAdmin(
    @Param('userId', ParseUUIDPipe) _userId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.isPlatformAdmin(req.user.sub);
  }

  @Get('departments')
  @Roles(...HOD_AUDIT_ROLES)
  @ApiOperation({ summary: 'Caller-tenant department options for HOD audit' })
  departments(@Req() req: RoleScopedRequest) {
    return this.service.departments(req.user.sub, req.organizationScope);
  }

  @Get('hod-audit/orphaned')
  @Roles(...HOD_AUDIT_ROLES)
  @ApiOperation({ summary: 'HOD-role users with no active department' })
  orphanedHods(@Req() req: RoleScopedRequest) {
    return this.service.orphanedHods(req.user.sub, req.organizationScope);
  }

  @Post('hod-audit/assign')
  @Roles(...HOD_AUDIT_ROLES)
  @ApiOperation({ summary: 'Assign an orphaned HOD to a department' })
  assignHod(@Body() dto: AssignHodDto, @Req() req: RoleScopedRequest) {
    return this.service.assignHod(req.user.sub, dto, req.organizationScope);
  }
}
