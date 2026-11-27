import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ClassesService } from './classes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CLASSES_READ_ROLES } from './classes-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * ClassesSubjectsController — subjects taught in a class section.
 * Split from ClassesController to respect controller line limits.
 */
@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesSubjectsController {
  constructor(private readonly classesService: ClassesService) {}

  @Get(':id/subjects')
  @Roles(...CLASSES_READ_ROLES, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'List subjects for a class section' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subjects returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.classesService.getSubjects(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    );
  }
}
