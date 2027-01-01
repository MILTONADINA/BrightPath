import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ApiProviderObservabilityCapabilityGuard,
  RequireApiProviderObservabilityCapability,
} from '../audit/api-provider-observability-capability.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  WorkflowPageQueryDto,
  WorkflowSchoolPageDto,
  WorkflowSubjectPageDto,
  WorkflowTransitionRecordPageDto,
  WorkflowTransitionRecordsQueryDto,
} from './dto/workflow-operator-reads.dto';
import {
  listOperatorSchools,
  listTransitionRecords,
  listWorkflowSubjects,
} from './workflow-operator-reads.helper';

/** Feature 94: paged reads of the platform operator's workflow screens. */
@ApiTags('Workflow contract')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('workflow-contract')
@UseGuards(SupabaseGuard, RolesGuard, ApiProviderObservabilityCapabilityGuard)
@SkipRoles()
export class WorkflowOperatorReadsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('schools')
  @RequireApiProviderObservabilityCapability(
    'workflow.outcome_admission.read',
    'workflow.transition_record.read',
  )
  @ApiOperation({ summary: 'Schools an operator picks from (max 100)' })
  @ApiOkResponse({ type: WorkflowSchoolPageDto })
  schools(@Query() query: WorkflowPageQueryDto) {
    return listOperatorSchools(this.prisma, query);
  }

  @Get('subjects')
  @RequireApiProviderObservabilityCapability(
    'workflow.outcome_admission.evaluate',
  )
  @ApiOperation({ summary: 'Published transitions that can be evaluated' })
  @ApiOkResponse({ type: WorkflowSubjectPageDto })
  subjects(@Query() query: WorkflowPageQueryDto) {
    return listWorkflowSubjects(query);
  }

  @Get('transition-records')
  @RequireApiProviderObservabilityCapability('workflow.transition_record.read')
  @ApiOperation({
    summary: 'Committed transition records of one school, newest first',
  })
  @ApiOkResponse({ type: WorkflowTransitionRecordPageDto })
  transitionRecords(@Query() query: WorkflowTransitionRecordsQueryDto) {
    return listTransitionRecords(this.prisma, query);
  }
}
