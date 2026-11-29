import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AlumniDmOperation } from './alumni-dm-operations';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniMentorshipMeasuresService } from './alumni-mentorship-measures.service';
import { AlumniMentorshipIdParamDto } from './dto/alumni-mentorship.dto';
import {
  AlumniMentorshipInventoryDto,
  AlumniMentorshipInventoryKillDto,
  AlumniMentorshipMeasureDto,
} from './dto/alumni-mentorship-measures.dto';
import {
  AlumniMentorshipInventoryResponseDto,
  AlumniMentorshipMeasureResultResponseDto,
  AlumniMentorshipProgrammeReportResponseDto,
} from './dto/alumni-mentorship-response.dto';
import { AlumniMentorshipInventoryKillResponseDto } from './dto/alumni-mentorship-transition-response.dto';

/** Feature 45 FR-007 event inventory, measures and programme report. */
@ApiTags('Alumni Mentorship')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({
  description: 'Not found, or RELEASE.OPERATION.DISABLED',
})
@Controller('mentorship')
@UseGuards(SupabaseGuard, AlumniDmOperationGuard)
export class AlumniMentorshipMeasuresController {
  constructor(
    private readonly scope: AlumniDmScopeService,
    private readonly measures: AlumniMentorshipMeasuresService,
  ) {}

  @Post('event-inventories')
  @AlumniDmOperation('MENTORSHIP_INVENTORY_APPROVE')
  @ApiOperation({
    summary:
      'Approve an event inventory (purpose, denominator, nonresponse, retention)',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipInventoryResponseDto,
    description: 'Inventory approved',
  })
  async approve(
    @Req() req: Request,
    @Body() dto: AlumniMentorshipInventoryDto,
  ) {
    const scope = await this.scope.resolve(req, 'mentorship.inventory.approve');
    return this.measures.approveInventory(scope, dto);
  }

  @Post('event-inventories/:id/kill')
  @AlumniDmOperation('MENTORSHIP_INVENTORY_APPROVE')
  @ApiOperation({ summary: 'Kill switch: stop collection and projection' })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipInventoryKillResponseDto,
    description: 'Inventory killed',
  })
  async kill(
    @Req() req: Request,
    @Param() p: AlumniMentorshipIdParamDto,
    @Body() _dto: AlumniMentorshipInventoryKillDto,
  ) {
    const scope = await this.scope.resolve(req, 'mentorship.inventory.approve');
    return this.measures.killInventory(scope, p.id);
  }

  @Post('measures')
  @AlumniDmOperation('MENTORSHIP_MEASURE_RECORD')
  @ApiOperation({
    summary: 'Record an observation; NOT_COLLECTED without an inventory',
  })
  @ApiResponse({
    status: 201,
    type: AlumniMentorshipMeasureResultResponseDto,
    description: 'Collected, or explicitly not collected',
  })
  async record(@Req() req: Request, @Body() dto: AlumniMentorshipMeasureDto) {
    const scope = await this.scope.resolveAny(req, [
      'mentorship.participate',
      'mentorship.review',
    ]);
    return this.measures.recordMeasure(scope, dto);
  }

  @Get('programme-report')
  @AlumniDmOperation('MENTORSHIP_PROGRAMME_REPORT')
  @ApiOperation({
    summary: 'Measures with completeness; NOT_COLLECTED / SUPPRESSED explicit',
  })
  @ApiResponse({
    status: 200,
    type: AlumniMentorshipProgrammeReportResponseDto,
    description: 'Programme report',
  })
  async report(@Req() req: Request) {
    const scope = await this.scope.resolve(req, 'mentorship.report');
    return this.measures.report(scope);
  }
}
