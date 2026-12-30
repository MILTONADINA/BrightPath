import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import {
  ConductSafetyAssignmentListQueryDto,
  ConductSafetyAssignmentPageDto,
} from './conduct-safety-assignment-read.dto';
import { ConductSafetyAssignmentReadService } from './conduct-safety-assignment-read.service';

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 403, description: 'No current school-named mandate' })
@Controller('disciplinary/conduct/schools/:organizationId/safety-assignments')
@UseGuards(SupabaseGuard)
export class ConductSafetyAssignmentReadController {
  constructor(
    private readonly assignments: ConductSafetyAssignmentReadService,
  ) {}

  @Get()
  @ProjectResponseOnto(ConductSafetyAssignmentPageDto)
  @ApiOperation({
    summary: 'List safety and retention assignments of a school',
  })
  @ApiResponse({ status: 200, type: ConductSafetyAssignmentPageDto })
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    if (req.user?.actorSub || req.user?.impersonationSessionId) {
      throw new ForbiddenException({ code: 'CONDUCT.APPROVER.NOT_NAMED' });
    }
    return this.assignments.list(
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        userId: requireActorId(req.user?.sub),
      },
      organizationId,
      query,
    );
  }
}
