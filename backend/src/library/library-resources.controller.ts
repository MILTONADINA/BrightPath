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
import { ApiOperation, ApiParam } from '@nestjs/swagger';
import { LibraryPageResponse } from './library-page.swagger';
import {
  ResourcePermissionResponseDto,
  ResourceUsageLogResponseDto,
  SharedResourceResponseDto,
} from './dto/library-resource-response.dto';
import {
  LibraryApi,
  LibraryOperation,
  LibraryResourceNotFound,
} from './library-money.swagger';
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
import { actorIdOf, tenantIdOf } from './library-request-identity.helper';

const RESOURCE_MANAGERS = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.HOD,
  UserRole.TEACHER,
];

/**
 * LibraryResourcesController — shared-library resource publish / permission /
 * usage routes. Actor and tenant come from the required-actor API, never from the request.
 */
@LibraryApi()
@Controller('library/resources')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryResourcesController {
  constructor(private readonly resourcesService: LibraryResourcesService) {}

  @Get()
  @Roles(...RESOURCE_MANAGERS)
  @ApiOperation({ summary: 'List shared resources in the caller tenant' })
  @LibraryPageResponse(SharedResourceResponseDto)
  list(
    @Query() query: ListSharedResourcesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.list(actorIdOf(req), tenantIdOf(req), query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...RESOURCE_MANAGERS)
  @LibraryOperation('Create a shared resource', SharedResourceResponseDto)
  create(
    @Body() dto: CreateSharedResourceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.create(dto, actorIdOf(req), tenantIdOf(req));
  }

  @Post('permissions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...RESOURCE_MANAGERS)
  @LibraryOperation(
    'Grant access to a shared resource',
    ResourcePermissionResponseDto,
  )
  @LibraryResourceNotFound()
  grantPermission(
    @Body() dto: GrantResourcePermissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.grantPermission(
      dto,
      actorIdOf(req),
      tenantIdOf(req),
    );
  }

  @Post(':resourceId/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(...RESOURCE_MANAGERS)
  @LibraryOperation(
    'Publish a shared resource',
    SharedResourceResponseDto,
    'ok',
  )
  @ApiParam({ name: 'resourceId', format: 'uuid' })
  @LibraryResourceNotFound()
  publish(
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.publish(
      resourceId,
      actorIdOf(req),
      tenantIdOf(req),
    );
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
  @LibraryOperation(
    'Log usage of a shared resource',
    ResourceUsageLogResponseDto,
  )
  @ApiParam({ name: 'resourceId', format: 'uuid' })
  @LibraryResourceNotFound()
  logUsage(
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Body() dto: LogResourceUsageDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.resourcesService.logUsage(
      resourceId,
      dto,
      actorIdOf(req),
      tenantIdOf(req),
    );
  }
}
