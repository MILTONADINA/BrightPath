import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  LMS_MATERIAL_AUTHOR_ROLES,
  LMS_MATERIAL_READ_ROLES,
} from './lms-access-roles';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import {
  LmsMaterialVersionsPageDto,
  LmsMaterialVersionsQueryDto,
} from './dto/lms-material-transition.dto';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsMaterialContentService } from './lms-material-content.service';
import { LmsMaterialContentDto } from './dto/lms-material-content.dto';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';

/** Re-authorized material read and the immutable publication history. */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms/materials')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsMaterialContentController {
  constructor(
    private readonly content: LmsMaterialContentService,
    private readonly drafts: LmsMaterialDraftService,
  ) {}

  @Get(':id/content')
  @ReleaseOperationDisabled('lms.material.content.read')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @ApiOperation({
    summary:
      'Read a material under the caller’s CURRENT audience (denied after withdrawal or relationship loss)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsMaterialContentDto })
  @ApiResponse({
    status: 404,
    description: 'Not found or not in your audience',
  })
  read(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.content.read({
      tenantId: requestTenantId(req),
      userId: requestActorId(req),
      roles: req.authorizedRoles ?? req.userRoles ?? [],
      materialId: id,
    });
  }

  @Get(':id/versions')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary: 'Immutable publication history (keyset, at most 100 per page)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsMaterialVersionsPageDto })
  @ApiResponse({
    status: 404,
    description: 'Material not found in your school',
  })
  versions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsMaterialVersionsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.drafts.listVersions(
      {
        tenantId: requestTenantId(req),
        userId: requestActorId(req),
        roleRows: req.authorizedRoleRows ?? [],
      },
      id,
      query,
    );
  }
}
