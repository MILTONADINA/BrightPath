import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import type { HodCaller } from './hod-headship';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { VerifyGradesDto } from './dto/verify-grades.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { gradeVerifierPrincipalId } from './hod-grade-verify-capability.helper';

@ApiTags('HOD')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('hod')
@UseGuards(SupabaseGuard, RolesGuard)
export class HodDelegationsController {
  constructor(private readonly hodService: HodService) {}

  @Get('department/:id/delegations')
  @ApiOperation({ summary: 'List all delegations' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findDelegations(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.findDelegations(id, tenantId, this.caller(req));
  }

  @Get('department/:id/delegations/active')
  @ApiOperation({ summary: 'List active delegations' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  findActiveDelegations(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.findActiveDelegations(
      id,
      tenantId,
      this.caller(req),
    );
  }

  @Post('department/:id/delegations')
  @ApiOperation({ summary: 'Create a delegation' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  createDelegation(
    @Param('id', ParseUUIDPipe) departmentId: string,
    @Body() dto: CreateDelegationDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const delegatorId = requireActorId(req.user?.sub);
    return this.hodService.createDelegation(
      {
        tenant_id: tenantId,
        department_id: departmentId,
        delegator_id: delegatorId,
        delegate_id: dto.delegate_id,
        permission_scope: { permission: dto.permission_scope.permission },
        permission_key: dto.permission_scope.permission,
        start_date: dto.start_date ? new Date(dto.start_date) : undefined,
        end_date: dto.end_date ? new Date(dto.end_date) : undefined,
        reason: dto.reason,
        is_active: true,
      },
      this.caller(req),
    );
  }

  @Patch('delegations/:id/revoke')
  @ApiOperation({ summary: 'Revoke a delegation' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  revokeDelegation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.hodService.revokeDelegation(id, tenantId, this.caller(req));
  }

  @Get('department/:id/grades/pending')
  @ApiOperation({ summary: 'Find pending grades for department' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  findPendingGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // The queue is read with the verifier's own grant: never while impersonating.
    const userId = gradeVerifierPrincipalId(req);
    const caller = { ...this.caller(req), userId };
    return this.hodService.findPendingGrades(id, tenantId, caller);
  }

  @Post('grades/verify')
  @ApiOperation({ summary: 'Verify grades' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  verifyGrades(@Body() dto: VerifyGradesDto, @Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const verifierId = gradeVerifierPrincipalId(req);
    return req.authorizedRoleRows === undefined
      ? this.hodService.verifyGrades(
          dto.gradeIds,
          verifierId,
          tenantId,
          req.userRoles,
        )
      : this.hodService.verifyGrades(
          dto.gradeIds,
          verifierId,
          tenantId,
          req.userRoles,
          req.authorizedRoleRows,
        );
  }

  private caller(req: RoleScopedRequest): HodCaller {
    const caller: HodCaller = {
      userId: requireActorId(req.user?.sub),
      roles: req.userRoles,
    };
    if (req.authorizedRoleRows !== undefined) {
      caller.roleRows = req.authorizedRoleRows;
    }
    return caller;
  }
}
