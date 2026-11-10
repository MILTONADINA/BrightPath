import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  ApproveDisclosurePolicyDto,
  RecognitionFieldsQueryDto,
  RecordAwardDecisionDto,
} from './dto/transcript-recognition.dto';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';

/**
 * FR-025 / US-90.13: award decisions, issuer disclosure policies, and the recognition
 * fields a transcript request may carry. No recognition field is published by default.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptRecognitionController {
  constructor(
    private readonly recognition: TranscriptRecognitionService,
    private readonly reads: TranscriptRecognitionReadService,
  ) {}

  @Post('transcript-recognition/award-decisions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Record an award decision and the learner consent state (append-only)',
  })
  recordAwardDecision(
    @Body() dto: RecordAwardDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.recognition.recordAwardDecision(tenantId, req.user.sub, dto);
  }

  @Post('transcript-recognition/disclosure-policies')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Approve the recognition fields an issuer may disclose (append-only version)',
  })
  approveDisclosurePolicy(
    @Body() dto: ApproveDisclosurePolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.recognition.approveDisclosurePolicy(
      tenantId,
      req.user.sub,
      dto,
    );
  }

  @Get('transcript-requests/:id/recognition-fields')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'List the recognition fields a transcript request may carry for an issuer',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  recognitionFields(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecognitionFieldsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.reads.recognitionFieldsForRequest(
      id,
      tenantId,
      query.issuer_id,
      req.user.sub,
    );
  }
}
