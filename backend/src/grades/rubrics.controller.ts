import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { RubricsService } from './rubrics.service';
import { ListRubricsDto } from './dto/list-rubrics.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * RubricsController — grading rubrics for standardized assessment scoring.
 * Tenant is resolved from the JWT, never from the request.
 */
@ApiTags('Rubrics')
@ApiBearerAuth('supabase-jwt')
@Controller('rubrics')
@UseGuards(SupabaseGuard, RolesGuard)
export class RubricsController {
  constructor(private readonly rubricsService: RubricsService) {}

  @Get()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'List grading rubrics for the tenant' })
  @ApiResponse({ status: 200, description: 'Grading rubric list' })
  listRubrics(
    @Query() query: ListRubricsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.rubricsService.listRubrics(tenantId, query.activeOnly);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Delete a grading rubric (cascades children)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grading rubric deleted' })
  @ApiResponse({ status: 404, description: 'Grading rubric not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.rubricsService.remove(id, req.user?.sub ?? '');
  }
}
