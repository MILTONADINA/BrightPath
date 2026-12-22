import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { auditRefusedAuthority } from '../audit/integrity/denied-authority-fact.helper';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  WorkOrderTypePage,
  WorkOrderTypePublishDto,
  WorkOrderTypePublished,
} from './dto/security-governed.dto';
import { typeView } from './security-governed-views.helper';

/**
 * Work-order type publication (feature 33 FR-017, FR-025). No appointment
 * source is bound, so the write refuses until one is.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops')
@UseGuards(SupabaseGuard, SecurityOperationsCapabilityGuard)
export class SecurityGovernedController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actors: SecurityActorService,
    private readonly configuration: SecurityGovernedConfigurationService,
  ) {}

  @Post('work-order-types')
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({ summary: 'Publish the next version of a work-order type' })
  @ProjectedResponse(WorkOrderTypePublished, { created: true })
  @ApiResponse({ status: 403, description: 'No current school appointment' })
  @ApiResponse({ status: 409, description: 'Stale version or reused id' })
  @ApiResponse({ status: 503, description: 'Appointment source not available' })
  async publishType(
    @Body() dto: WorkOrderTypePublishDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    const result = await auditRefusedAuthority(
      this.prisma,
      actor,
      'facility.workorder_type.publish',
      () =>
        this.configuration.publishWorkOrderType(actor, {
          id: dto.id,
          expectedVersion: dto.expected_version,
          typeCode: dto.type_code,
          requiredEvidenceKinds: dto.required_evidence_kinds,
        }),
    );
    return {
      publication: typeView(result.publication),
      replayed: result.replayed,
    };
  }

  @Get('work-order-types')
  @RequireSecurityCapability('facility.workorder.manage')
  @ApiOperation({ summary: "Work-order type versions of the caller's school" })
  @ProjectedResponse(WorkOrderTypePage)
  async listTypes(
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.configuration.listWorkOrderTypes(
      await this.actors.resolve(req.user),
      query,
    );
  }
}
