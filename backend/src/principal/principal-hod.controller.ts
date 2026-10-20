import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PrincipalService } from './principal.service';
import { PrincipalHodService } from './principal-hod.service';
import { PrincipalAssignHodDto } from './dto/assign-hod.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

type AuthedReq = Request & RoleScopedRequest;

/**
 * HOD assignment write endpoint for the principal "HOD Audit & Migration" tool.
 * Lives in a sibling controller to keep PrincipalController under the line
 * limit. Shares the @Controller('principal') prefix. tenant_id is resolved from
 * the caller's JWT, never the request body.
 */
@ApiTags('Principal')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('principal')
@UseGuards(SupabaseGuard, RolesGuard)
export class PrincipalHodController {
  constructor(
    private readonly principal: PrincipalService,
    private readonly hod: PrincipalHodService,
  ) {}

  @Post('assign-hod')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.TVET_PRINCIPAL,
    UserRole.ADMIN,
    UserRole.ORG_ADMIN,
    UserRole.PLATFORM_ADMIN,
  )
  @ApiOperation({ summary: 'Assign a user as Head of Department' })
  async assignHod(@Body() dto: PrincipalAssignHodDto, @Req() req: AuthedReq) {
    const tenantId = await this.principal.resolveTenantId(
      req.user?.tenant_id,
      requireActorId(req.user?.sub),
    );
    return this.hod.assignHod(
      tenantId,
      dto.department_id,
      dto.hod_id,
      requireActorId(req.user?.sub),
      req.organizationScope,
      dto.reason,
    );
  }
}
