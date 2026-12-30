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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { AlumniChaptersService } from './alumni-chapters.service';
import {
  AlumniOutcomesApproveChapterDto,
  AlumniOutcomesChapterListQueryDto,
  AlumniOutcomesCreateChapterDto,
} from './dto/alumni-outcomes-geography.dto';
import {
  AlumniOutcomesChapterPageDto,
  AlumniOutcomesChapterViewDto,
} from './dto/alumni-outcomes-response.dto';

const ROW = 'BP-BLUEPRINT-0728-001' as const;

@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('alumni/chapters')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOutcomesActivationGuard)
export class AlumniChaptersController {
  constructor(private readonly chapters: AlumniChaptersService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.CHAPTER_CREATE })
  @ApiOperation({
    summary:
      'Create a regional chapter pending separate approval; no inferred members',
  })
  @ApiResponse({
    status: 201,
    type: AlumniOutcomesChapterViewDto,
    description: 'Chapter pending approval',
  })
  create(
    @Body() dto: AlumniOutcomesCreateChapterDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.chapters.create(ctx, dto);
  }

  @Post(':chapterId/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.CHAPTER_APPROVE })
  @ApiOperation({
    summary: 'Approve a chapter (approver must differ from creator)',
  })
  @ApiParam({ name: 'chapterId', format: 'uuid' })
  @ApiCreatedResponse({ type: AlumniOutcomesChapterViewDto })
  approve(
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Body() dto: AlumniOutcomesApproveChapterDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesChapterViewDto> {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.chapters.approve(ctx, chapterId, dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({ row: ROW, capability: CAP.CHAPTER_READ })
  @ApiOperation({ summary: 'List chapters (keyset, at most 100)' })
  @ApiOkResponse({ type: AlumniOutcomesChapterPageDto })
  list(
    @Query() query: AlumniOutcomesChapterListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesChapterPageDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.chapters.list(ctx, query);
  }
}
