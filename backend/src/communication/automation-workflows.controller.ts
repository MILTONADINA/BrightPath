import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { COMM_ADMIN_ROLES } from './comm-admin.access';
import {
  AutomationWorkflowsService,
  AutomationWorkflowResponse,
} from './automation-workflows.service';
import {
  AutomationWorkflowExecutionsService,
  WorkflowExecutionResponse,
} from './automation-workflow-executions.service';
import {
  CreateAutomationWorkflowDto,
  UpdateAutomationWorkflowDto,
  ToggleAutomationWorkflowDto,
} from './dto/automation-workflow.dto';
import { tenantWideWorkflowActor } from './automation-workflow-authority.helper';

/**
 * Tenant-global automation workflows require a NULL-organization admin grant;
 * the authenticated tenant snapshot is carried into every service operation.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/workflows')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...COMM_ADMIN_ROLES)
export class AutomationWorkflowsController {
  constructor(
    private readonly service: AutomationWorkflowsService,
    private readonly executions: AutomationWorkflowExecutionsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List automation workflows for the caller tenant' })
  list(@Req() req: RoleScopedRequest): Promise<AutomationWorkflowResponse[]> {
    return this.service.list(tenantWideWorkflowActor(req));
  }

  @Post()
  @ApiOperation({ summary: 'Create an automation workflow' })
  create(
    @Body() dto: CreateAutomationWorkflowDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AutomationWorkflowResponse> {
    return this.service.create(tenantWideWorkflowActor(req), dto);
  }

  @Get(':workflowId/executions')
  @ApiOperation({ summary: 'List recent executions for a workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  @ApiQuery({ name: 'limit', required: false, type: Number, minimum: 1 })
  listExecutions(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Query('limit') limit: string | undefined,
    @Req() req: RoleScopedRequest,
  ): Promise<WorkflowExecutionResponse[]> {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
    return this.executions.list(
      tenantWideWorkflowActor(req),
      workflowId,
      Number.isFinite(parsed) ? parsed : 50,
    );
  }

  @Patch(':workflowId')
  @ApiOperation({ summary: 'Update an automation workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  update(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Body() dto: UpdateAutomationWorkflowDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AutomationWorkflowResponse> {
    return this.service.update(tenantWideWorkflowActor(req), workflowId, dto);
  }

  @Post(':workflowId/toggle')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Enable or disable an automation workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  async toggle(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Body() dto: ToggleAutomationWorkflowDto,
    @Req() req: RoleScopedRequest,
  ): Promise<void> {
    await this.service.toggle(
      tenantWideWorkflowActor(req),
      workflowId,
      dto.enabled,
    );
  }

  @Delete(':workflowId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete an automation workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  async remove(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<void> {
    await this.service.remove(tenantWideWorkflowActor(req), workflowId);
  }
}
