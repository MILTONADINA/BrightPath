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
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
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

/**
 * Communication automation-workflow endpoints. Tenant is taken from the caller
 * JWT inside the service; only communication admins may manage workflows.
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
  list(@Req() req: Request): Promise<AutomationWorkflowResponse[]> {
    return this.service.list(req.user?.sub ?? '');
  }

  @Post()
  @ApiOperation({ summary: 'Create an automation workflow' })
  create(
    @Body() dto: CreateAutomationWorkflowDto,
    @Req() req: Request,
  ): Promise<AutomationWorkflowResponse> {
    return this.service.create(req.user?.sub ?? '', dto);
  }

  @Get(':workflowId/executions')
  @ApiOperation({ summary: 'List recent executions for a workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  @ApiQuery({ name: 'limit', required: false, type: Number, minimum: 1 })
  listExecutions(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Query('limit') limit: string | undefined,
    @Req() req: Request,
  ): Promise<WorkflowExecutionResponse[]> {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
    return this.executions.list(
      req.user?.sub ?? '',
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
    @Req() req: Request,
  ): Promise<AutomationWorkflowResponse> {
    return this.service.update(req.user?.sub ?? '', workflowId, dto);
  }

  @Post(':workflowId/toggle')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Enable or disable an automation workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  async toggle(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Body() dto: ToggleAutomationWorkflowDto,
    @Req() req: Request,
  ): Promise<void> {
    await this.service.toggle(req.user?.sub ?? '', workflowId, dto.enabled);
  }

  @Delete(':workflowId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete an automation workflow' })
  @ApiParam({ name: 'workflowId', format: 'uuid' })
  async remove(
    @Param('workflowId', ParseUUIDPipe) workflowId: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.service.remove(req.user?.sub ?? '', workflowId);
  }
}
