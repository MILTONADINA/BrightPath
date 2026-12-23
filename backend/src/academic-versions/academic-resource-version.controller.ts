import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AcademicResourceVersionService } from './academic-resource-version.service';
import {
  ACADEMIC_VERSION_PUBLISH_ROLES,
  ACADEMIC_VERSION_READ_ROLES,
} from './academic-version-common.helper';
import {
  RecordBoundaryResourceListQueryDto,
  RecordBoundaryResourceViewDto,
} from './dto/record-boundary-resource.dto';
import {
  AcademicResourceChangeViewDto,
  AcademicResourceLinkedViewDto,
  AcademicResourcePublishDto,
  AcademicResourceSupersedeDto,
} from './academic-resource-version-facility.dto';
import { ApiResourcePageOk } from './academic-versions-docs.helper';

/** Room/resource definitions (BP-ACADEMIC-RESOURCE-VERSION-001, FR-037, FR-038). */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/resources')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicResourceVersionController {
  constructor(private readonly resources: AcademicResourceVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({
    summary:
      'Define a resource (no booking, access or safety certification); idempotent by intent_id',
  })
  @ApiResponse({ status: 201, type: AcademicResourceLinkedViewDto })
  @ApiResponse({ status: 409, description: 'ACADEMIC_VERSION_INTENT_REUSED' })
  @ApiResponse({ status: 422, description: 'ACADEMIC_RESOURCE_VALUE_INVALID' })
  publish(
    @Req() req: RoleScopedRequest,
    @Body() dto: AcademicResourcePublishDto,
  ) {
    return this.resources.publish(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post(':resourceKey/supersede')
  @Roles(...ACADEMIC_VERSION_PUBLISH_ROLES)
  @ApiOperation({
    summary:
      'Append the next version of a resource; earlier versions stay referenceable. ' +
      'Reports the future bookings the change invalidates; rewrites none.',
  })
  @ApiResponse({ status: 201, type: AcademicResourceChangeViewDto })
  @ApiResponse({
    status: 409,
    description: 'ACADEMIC_VERSION_STALE or ACADEMIC_VERSION_INTENT_REUSED',
  })
  @ApiResponse({ status: 422, description: 'ACADEMIC_RESOURCE_VALUE_INVALID' })
  supersede(
    @Req() req: RoleScopedRequest,
    @Param('resourceKey', ParseUUIDPipe) resourceKey: string,
    @Body() dto: AcademicResourceSupersedeDto,
  ) {
    return this.resources.supersede(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      resourceKey,
      dto,
    );
  }

  @Get()
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({
    summary: 'Current resources of this school (max 100 per page)',
  })
  @ApiResourcePageOk()
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: RecordBoundaryResourceListQueryDto,
  ) {
    return this.resources.list(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get(':resourceKey/versions')
  @Roles(...ACADEMIC_VERSION_READ_ROLES)
  @ApiOperation({ summary: 'Every version of one resource, newest first' })
  @ApiOkResponse({ type: [RecordBoundaryResourceViewDto] })
  history(
    @Req() req: RoleScopedRequest,
    @Param('resourceKey', ParseUUIDPipe) resourceKey: string,
  ) {
    return this.resources.history(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      resourceKey,
    );
  }
}
