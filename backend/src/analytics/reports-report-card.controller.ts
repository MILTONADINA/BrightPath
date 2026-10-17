import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { ReportsReportCardService } from './reports-report-card.service';
import { GenerateReportCardDto } from './dto/generate-report-card.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

const REPORT_CARD_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;

/**
 * URL-returning wrapper over the report-card resource, mounted on the
 * `reports` base so the portal's POST /reports/report-card call resolves.
 */
@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@Controller('reports')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportsReportCardController {
  constructor(private readonly service: ReportsReportCardService) {}

  @Post('report-card')
  @Roles(...REPORT_CARD_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary: 'Resolve the streaming report-card URL for a student and term',
  })
  @ApiResponse({ status: 201, description: 'Report card URL' })
  @ApiResponse({ status: 404, description: 'Student or tenant not found' })
  generateReportCard(
    @Body() dto: GenerateReportCardDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.resolveUrl(
      req.user.sub,
      dto,
      req.user.tenant_id,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
