import {
  Controller,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  BadRequestException,
  NotFoundException,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationSchoolWriteService } from './organization-school-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { MoveOrgSchoolDto } from './dto/move-org-school.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * feature-36 FR-015 (BP-SCHOOL-MOVE-001). Kept out of OrganizationSchoolController
 * so that controller stays under the 150-line limit. The service requires the
 * caller to hold authority in BOTH the source school and the destination group.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationSchoolMoveController {
  constructor(
    private readonly schoolWriteService: OrganizationSchoolWriteService,
  ) {}

  @Post('schools/:id/move')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.ORG_ADMIN)
  @ApiOperation({
    summary:
      'Move a leaf school under a group of the caller tenant (source and destination authority required)',
  })
  @ApiResponse({ status: 201, description: 'School moved (or replayed)' })
  @ApiResponse({
    status: 400,
    description: 'Malformed id, invalid body or missing tenant context',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Source or destination authority missing',
  })
  @ApiResponse({
    status: 404,
    description: 'School or destination not found in the caller tenant',
  })
  @ApiResponse({
    status: 409,
    description:
      'SCHOOL.MOVE.DESTINATION_INVALID, SCHOOL.MOVE.BASE_CONFLICT or SCHOOL.MOVE.INTENT_CONFLICT',
  })
  async moveSchool(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveOrgSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    const moved = await this.schoolWriteService.moveSchool(
      user.tenant_id,
      id,
      {
        destinationOrganizationId: dto.destination_organization_id,
        expectedParentOrganizationId: dto.expected_parent_organization_id,
        intentId: dto.intent_id,
        actorId: user.sub ?? null,
      },
      req.organizationScope,
    );
    if (!moved) {
      throw new NotFoundException('School not found');
    }
    return moved;
  }
}
