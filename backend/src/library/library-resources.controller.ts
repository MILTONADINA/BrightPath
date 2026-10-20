import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LibraryResourcesService } from './library-resources.service';
import {
  CreateSharedResourceDto,
  GrantResourcePermissionDto,
  ListSharedResourcesQueryDto,
  LogResourceUsageDto,
} from './dto/library-resources.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { actorIdOf } from './library-request-identity.helper';

/**
 * LibraryResourcesController — shared-library resource publish / permission /
 * usage routes. Tenant is resolved from the JWT, never from the request.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@Controller('library/resources')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryResourcesController {
  constructor(private readonly resourcesService: LibraryResourcesService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.HOD,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'List shared resources in the caller tenant' })
  @ApiResponse({ status: 200, description: 'Shared resources returned' })
  list(
    @Query() query: ListSharedResourcesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.list(actorIdOf(req), query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.HOD,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Create a shared resource' })
  @ApiResponse({ status: 201, description: 'Shared resource created' })
  create(
    @Body() dto: CreateSharedResourceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.create(dto, actorIdOf(req));
  }

  @Post('permissions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.HOD,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Grant access to a shared resource' })
  @ApiResponse({ status: 201, description: 'Permission granted' })
  @ApiResponse({ status: 404, description: 'Shared resource not found' })
  grantPermission(
    @Body() dto: GrantResourcePermissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.grantPermission(dto, actorIdOf(req));
  }

  @Post(':resourceId/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.HOD,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Publish a shared resource' })
  @ApiParam({ name: 'resourceId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Shared resource published' })
  @ApiResponse({ status: 404, description: 'Shared resource not found' })
  publish(
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.publish(resourceId, actorIdOf(req));
  }

  @Post(':resourceId/usage')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.HOD,
    UserRole.TEACHER,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'Log usage of a shared resource' })
  @ApiParam({ name: 'resourceId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Usage logged' })
  @ApiResponse({ status: 404, description: 'Shared resource not found' })
  logUsage(
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Body() dto: LogResourceUsageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.logUsage(resourceId, dto, actorIdOf(req));
  }
}
