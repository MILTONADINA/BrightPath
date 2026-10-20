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
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentFeePageQueryDto } from './dto/student-fee-page-query.dto';
import { FinanceDashboardService } from './finance-dashboard.service';
import { requireActorId } from '../common/require-actor-id';

const ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PRINCIPAL,
  UserRole.PARENT,
  UserRole.STUDENT,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/students/:studentId/fees')
@UseGuards(SupabaseGuard, RolesGuard, ParentChildGuard)
export class FinanceStudentFeesController {
  constructor(private readonly dashboard: FinanceDashboardService) {}

  @Get('detailed')
  @Roles(...ROLES)
  @ApiOperation({ summary: 'Detailed per-student fee page' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  detailed(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: StudentFeePageQueryDto,
  ) {
    return this.dashboard.getStudentFeesDetailed(
      requireActorId(req.user?.sub),
      studentId,
      query.limit ?? 25,
      query.after,
      req.organizationScope,
    );
  }

  @Get()
  @Roles(...ROLES)
  @ApiOperation({ summary: 'Per-student fee page' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  list(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: StudentFeePageQueryDto,
  ) {
    return this.dashboard.getStudentFees(
      requireActorId(req.user?.sub),
      studentId,
      query.limit ?? 25,
      query.after,
      req.organizationScope,
    );
  }
}
