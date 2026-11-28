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
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_OPERATIONS,
} from '../common/capabilities/employment-relationships.capabilities';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EmploymentOperation,
} from './employment-relationships-capability.guard';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import * as dtos from './dto/employment-relationships.dto';
import * as doc from './employment-relationships.controller.swagger';
import * as routes from './employment-relationships.controller.routes';

/**
 * feature-17 employment relationships (BP-EMPLOYMENT-TERMS-001). Every route is
 * absent from the release profile, so EmploymentAdmissionGuard answers
 * `404 RELEASE.OPERATION.DISABLED` before auth or any domain read. When a
 * profile admits one, the per-operation capability (deny-by-default) still
 * decides; the role label below only resolves the caller's school scope.
 */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@ApiNotFoundResponse(doc.CLASS_NOT_FOUND)
@Controller('hr/employments')
@UseGuards(
  EmploymentAdmissionGuard,
  SupabaseGuard,
  RolesGuard,
  EmploymentCapabilityGuard,
)
@Roles(UserRole.ADMIN)
export class EmploymentRelationshipsController {
  constructor(
    private readonly terms: EmploymentRelationshipsTermsService,
    private readonly reads: EmploymentRelationshipsReadService,
  ) {}

  @Post()
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.CREATE,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_CREATE,
  )
  @ApiOperation(doc.CREATE_OPERATION)
  @ApiResponse(doc.CREATE_201)
  @ApiResponse(doc.CREATE_409)
  @ApiResponse(doc.CREATE_422)
  create(
    @Body() dto: dtos.EmploymentRelationshipsCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.create(this.terms, dto, req);
  }

  @Post(':id/versions')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.VERSION,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_VERSION,
  )
  @ApiOperation(doc.ADD_VERSION_OPERATION)
  @ApiResponse(doc.ADD_VERSION_201)
  @ApiResponse(doc.ADD_VERSION_409)
  addVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.EmploymentRelationshipsVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.addVersion(this.terms, id, dto, req);
  }

  @Get()
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LIST,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_READ,
  )
  @ApiOperation(doc.LIST_OPERATION)
  @ApiResponse(doc.LIST_200)
  list(
    @Query() query: dtos.EmploymentRelationshipsListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.list(this.reads, query, req);
  }

  @Get(':id')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.READ,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_READ,
  )
  @ApiOperation(doc.FIND_ONE_OPERATION)
  @ApiResponse(doc.FIND_ONE_200)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.findOne(this.reads, id, req);
  }
}
