import {
  Body,
  type CanActivate,
  Controller,
  type ExecutionContext,
  Get,
  Headers,
  Injectable,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { requireIdempotencyKey } from '../organization/organization-institutions-scope.helper';
import {
  SchoolInstitutionTypePageDto,
  SchoolInstitutionTypePickDto,
  SchoolInstitutionTypeQueryDto,
  SchoolInstitutionTypeViewDto,
} from './dto/school-institution-type.dto';
import { SchoolInstitutionTypeService } from './school-institution-type.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';

type OwnerRequest = RoleScopedRequest & Request;

function ownerIdentity(req: OwnerRequest) {
  return {
    userId: requestGrantPrincipalId(req),
    tenantId: requireTenantId(req.user?.tenant_id),
  };
}

/** Check the live owner and this session's elevation before even a cache hit. */
@Injectable()
export class SchoolTypeOwnerGuard implements CanActivate {
  constructor(private readonly authority: TenancyLifecycleAuthority) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<OwnerRequest>();
    const { userId } = ownerIdentity(req);
    await this.authority.assertGranted(userId, 'school.rename', req);
    return true;
  }
}

/**
 * Feature 24 SV-8: the recorded owner classifies their schools. Both routes ask
 * the owner's school-record authority (`school.rename`: live owner record plus
 * TENANT_LIFECYCLE step-up); a role label admits nobody.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@Controller('organization/school-institution-types')
@UseGuards(SupabaseGuard, RolesGuard, SchoolTypeOwnerGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class SchoolInstitutionTypeController {
  constructor(private readonly types: SchoolInstitutionTypeService) {}

  @Get()
  @ApiOperation({
    summary: 'List the owner’s schools with their institution type (max 100)',
  })
  @ProjectedResponse(SchoolInstitutionTypePageDto)
  async list(
    @Query() query: SchoolInstitutionTypeQueryDto,
    @Req() req: OwnerRequest,
  ): Promise<SchoolInstitutionTypePageDto> {
    const { tenantId } = ownerIdentity(req);
    return this.types.list(tenantId, query);
  }

  @Post(':id')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Leaf organization id' })
  @ApiOperation({
    summary:
      'Save an unclassified school’s institution type for another person to publish',
  })
  @ApiNotFoundResponse({ description: 'School not found in the caller tenant' })
  @ApiConflictResponse({
    description: 'INSTITUTION.VERSION.CONFLICT or intent reuse',
  })
  @ProjectedResponse(SchoolInstitutionTypeViewDto, { created: true })
  async pick(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SchoolInstitutionTypePickDto,
    @Req() req: OwnerRequest,
    @Headers('idempotency-key') key?: string,
  ): Promise<SchoolInstitutionTypeViewDto> {
    requireIdempotencyKey(key);
    return this.types.pick(ownerIdentity(req), id, dto, req);
  }
}
