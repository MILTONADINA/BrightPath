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
  ConductAuthorityCandidatePageDto,
  ConductPurposeGrantPageDto,
} from './conduct-authority-read.dto';
import { ConductAuthorityReadService } from './conduct-authority-read.service';
import { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

const readerOf = (req: AuthenticatedRequest) => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  userId: requireActorId(req.user?.sub),
});

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 403, description: 'No current school-named mandate' })
@Controller('disciplinary/conduct/schools/:organizationId')
@UseGuards(SupabaseGuard)
export class ConductAuthorityReadController {
  constructor(private readonly reads: ConductAuthorityReadService) {}

  @Get('purpose-grants')
  @ProjectResponseOnto(ConductPurposeGrantPageDto)
  @ApiOperation({ summary: 'List the purpose grants of a school' })
  @ApiResponse({ status: 200, type: ConductPurposeGrantPageDto })
  purposeGrants(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reads.purposeGrants(readerOf(req), organizationId, query);
  }

  @Get('authority-candidates')
  @ProjectResponseOnto(ConductAuthorityCandidatePageDto)
  @ApiOperation({
    summary: 'List the staff a named conduct approver may choose',
  })
  @ApiResponse({ status: 200, type: ConductAuthorityCandidatePageDto })
  candidates(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ConductSafetyAssignmentListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reads.candidates(readerOf(req), organizationId, query);
  }
}
