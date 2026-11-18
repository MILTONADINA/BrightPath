import {
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  CLINICAL_READ_PURPOSE_PORT,
  CLINICAL_RELEASE_OPERATION,
  type ClinicalReadContext,
  type ClinicalReadPurposePort,
} from './clinical.helper';
import {
  CLINICAL_DETAIL_RELEASE_OPERATION,
  ClinicalEncounterDetailDocs,
  ClinicalMedicationOrderDetailDocs,
  readClinicalEncounterDetail,
  readClinicalMedicationOrderDetail,
} from './clinical-detail.helper';
import {
  ClinicalDetailEncounterQueryDto,
  ClinicalDetailMedicationOrderQueryDto,
  ClinicalDetailEncounterDto,
  ClinicalDetailMedicationOrderDto,
} from './dto/clinical-detail.dto';

type ClinicalRequest = Request & RoleScopedRequest;

/**
 * Feature 07: GET /clinical/encounters/{id} and
 * GET /clinical/medication-orders/{id}. FR-009: no clinical operation is
 * admitted by the release profile, so both routes answer the registered
 * disabled response before any guard, pipe or domain read. Role rank grants
 * nothing: the route roles only resolve the actor's school scope; the read
 * purpose and the clinical content capability are checked behind the
 * fail-closed purpose port.
 */
@ApiTags('Clinical')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical')
@ReleaseOperationDisabled(CLINICAL_RELEASE_OPERATION.FAMILY)
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalDetailController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLINICAL_READ_PURPOSE_PORT)
    private readonly purposes: ClinicalReadPurposePort,
  ) {}

  @Get('encounters/:id')
  @ReleaseOperationDisabled(CLINICAL_DETAIL_RELEASE_OPERATION.ENCOUNTER_READ)
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalEncounterDetailDocs()
  @ApiOkResponse({ type: ClinicalDetailEncounterDto })
  readEncounter(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ClinicalDetailEncounterQueryDto,
    @Req() req: ClinicalRequest,
  ): Promise<ClinicalDetailEncounterDto> {
    return readClinicalEncounterDetail(
      this.prisma,
      this.purposes,
      readContext(req),
      id,
      query,
    );
  }

  @Get('medication-orders/:id')
  @ReleaseOperationDisabled(
    CLINICAL_DETAIL_RELEASE_OPERATION.MEDICATION_ORDER_READ,
  )
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalMedicationOrderDetailDocs()
  @ApiOkResponse({ type: ClinicalDetailMedicationOrderDto })
  readMedicationOrder(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ClinicalDetailMedicationOrderQueryDto,
    @Req() req: ClinicalRequest,
  ): Promise<ClinicalDetailMedicationOrderDto> {
    return readClinicalMedicationOrderDetail(
      this.prisma,
      this.purposes,
      readContext(req),
      id,
      query,
    );
  }
}

function readContext(req: ClinicalRequest): ClinicalReadContext {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
    scope: req.organizationScope,
  };
}
