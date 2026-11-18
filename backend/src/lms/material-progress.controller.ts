import {
  Controller,
  Post,
  Body,
  Param,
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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { MaterialProgressService } from './material-progress.service';
import { TrackMaterialProgressDto } from './dto/material-progress.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireActorId } from '../common/require-actor-id';

/**
 * MaterialProgressController — student learning-progress tracking against
 * course materials. Tenant + student are resolved from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class MaterialProgressController {
  constructor(private readonly progressService: MaterialProgressService) {}

  @Post('materials/:materialId/progress')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Track this student progress on a course material' })
  @ApiParam({ name: 'materialId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Progress recorded' })
  @ApiResponse({
    status: 404,
    description: 'Course material or student not found',
  })
  track(
    @Param('materialId', ParseUUIDPipe) materialId: string,
    @Body() dto: TrackMaterialProgressDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.progressService.track(
      materialId,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
