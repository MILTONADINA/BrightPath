import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  ApproveIssuerSchemaDto,
  MinimizedTranscriptDto,
} from './dto/transcript-issuer.dto';
import { TranscriptIssuerSchemaService } from './transcript-issuer-schema.service';
import { TranscriptDocumentService } from './transcript-document.service';
import {
  TranscriptIssuerSchemaRowResponseDto,
  TranscriptMinimizedDocumentResponseDto,
} from './dto/transcript-issuer-response.dto';

/**
 * FR-011 / US-90.6: approve an issuer's field allowlist, and issue a transcript
 * document that carries only the approved fields.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptIssuerController {
  constructor(
    private readonly schemas: TranscriptIssuerSchemaService,
    private readonly documents: TranscriptDocumentService,
  ) {}

  @Post('transcript-issuer-schemas')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Approve a new transcript field allowlist version for an issuer (fields must come from the closed catalogue)',
  })
  @ApiCreatedResponse({ type: TranscriptIssuerSchemaRowResponseDto })
  approveSchema(
    @Body() dto: ApproveIssuerSchemaDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptIssuerSchemaRowResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.schemas.approveSchema(tenantId, req.user.sub, dto);
  }

  @Post('transcript-documents/minimized')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({
    summary:
      'Issue a transcript document minimized to the issuer approved schema; refused (422) when no schema is approved',
  })
  @ApiCreatedResponse({ type: TranscriptMinimizedDocumentResponseDto })
  issueMinimized(
    @Body() dto: MinimizedTranscriptDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptMinimizedDocumentResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.documents.issueMinimizedDocument(
      tenantId,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
      dto,
    );
  }
}
