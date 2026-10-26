import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { CourseMaterialResponseDto } from './dto/course-material-response.dto';

/**
 * LmsMaterialsCreateController — create course-material metadata rows.
 * INV-STORAGE-006: a file is attached by the opaque id of the caller's own
 * usable canonical upload (`file_id`); the former multipart
 * POST /lms/materials/upload, which wrote bytes itself and returned a public
 * URL, is retired. Tenant/organization always come from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMaterialsCreateController {
  constructor(private readonly service: LmsMaterialsCreateService) {}

  @Post('materials')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Create a course-material metadata record' })
  @ApiResponse({
    status: 201,
    description: 'Course material created',
    type: CourseMaterialResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 404,
    description: 'File, course, subject or class not found',
  })
  @ApiResponse({
    status: 409,
    description: 'FILE.NOT_READY (retry) or FILE.ALREADY_ATTACHED',
  })
  @ApiResponse({ status: 422, description: 'FILE.REJECTED' })
  create(@Body() dto: CreateCourseMaterialDto, @Req() req: RoleScopedRequest) {
    return this.service.create(
      requireActorId(req.user?.sub),
      requireTenantId(req.user?.tenant_id),
      dto,
      req.authorizedRoleRows ?? [],
    );
  }
}
