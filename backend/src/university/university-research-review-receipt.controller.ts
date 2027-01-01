import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchReviewReceiptService } from './university-research-review-receipt.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ResearchReviewReceiptDto,
  ResearchReviewStateDto,
} from './dto/university-research-review-receipt.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import {
  ExaminationGrantScope,
  ResearchSchoolScopeGuard,
} from './research-school-scope.guard';

/**
 * UniversityResearchReviewReceiptController - FR-013 / US-77.6. The registrar
 * records examiner receipt events and reads the durable review state. Authority is
 * the research.examiner.appoint capability, checked by the service (role labels
 * grant nothing).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ExaminationGrantScope()
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchReviewReceiptController {
  constructor(
    private readonly service: UniversityResearchReviewReceiptService,
  ) {}

  @Post(':id/examiners/:aid/receipts')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary: 'Record an examiner receipt event and return the review state',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'aid', format: 'uuid' })
  @ApiResponse({ status: 201, type: ResearchReviewStateDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Project or appointment not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.VERSION.CONFLICT, RESEARCH.INTENT.CONFLICT',
  })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('aid', ParseUUIDPipe) aid: string,
    @Body() dto: ResearchReviewReceiptDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.record(researchAuthorityContext(req), id, aid, dto);
  }

  @Get(':id/examiners/:aid/review-state')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Read the review state: pending (named reason) or completed, examiner identity minimised',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'aid', format: 'uuid' })
  @ApiResponse({ status: 200, type: ResearchReviewStateDto })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Project or appointment not found' })
  state(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('aid', ParseUUIDPipe) aid: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.state(researchAuthorityContext(req), id, aid);
  }
}
