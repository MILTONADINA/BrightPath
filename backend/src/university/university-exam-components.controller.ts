import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamComponentsService } from './university-exam-components.service';
import {
  CreateExamComponentDto,
  ListExamComponentsQueryDto,
} from './dto/university-exam-component.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamComponentView } from './dto/university-exam-registration-response.dto';

/** FR-008 assessment components for tertiary exam periods. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/components')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamComponentsController {
  constructor(private readonly components: UniversityExamComponentsService) {}

  @Get()
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary: 'List assessment components for an exam period (max 100)',
  })
  @ApiResponse({
    status: 200,
    type: [UniversityExamComponentView],
    description: 'Components returned',
  })
  listComponents(
    @Query() query: ListExamComponentsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.components.listComponents(
      universityAuthorizationContext(req),
      query.examPeriodId,
    );
  }

  @Post()
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_CONFIG_ADMINISTER')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create an assessment component under a course and period',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamComponentView,
    description: 'Component created',
  })
  @ApiResponse({ status: 409, description: 'Component key already exists' })
  createComponent(
    @Body() dto: CreateExamComponentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.components.createComponent(
      universityAuthorizationContext(req),
      dto,
    );
  }
}
