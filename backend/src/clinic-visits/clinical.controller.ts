import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  ClinicalEffectCardinality,
  ZERO_OR_ONE,
} from '../clinical-effects/clinical-effect.contract';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import {
  CLINICAL_READ_PURPOSE_PORT,
  CLINICAL_RELEASE_OPERATION,
  ClinicalCreateEncounterDocs,
  ClinicalListEncountersDocs,
  ClinicalListMedicationOrdersDocs,
  listClinicalEncounters,
  listClinicalMedicationOrders,
  requireIdempotencyKey,
  type ClinicalReadContext,
  type ClinicalReadPurposePort,
} from './clinical.helper';
import {
  ClinicalCreateEncounterDto,
  ClinicalListEncountersQueryDto,
  ClinicalListMedicationOrdersQueryDto,
  ClinicalEncounterCreateResultDto,
  ClinicalEncounterPageDto,
  ClinicalMedicationOrderPageDto,
} from './dto/clinical.dto';

type ClinicalRequest = Request & RoleScopedRequest;

/**
 * Feature 07: POST /clinical/encounters, GET /clinical/encounters and
 * GET /clinical/medication-orders. FR-009: no clinical operation is admitted
 * by the release profile, so every route answers the registered disabled
 * response before any guard, pipe or domain read. Role rank grants nothing:
 * the route roles only resolve the actor's school scope; the exact clinical
 * capability is checked behind the fail-closed ports.
 */
@ApiTags('Clinical')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical')
@ReleaseOperationDisabled(CLINICAL_RELEASE_OPERATION.FAMILY)
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalController {
  constructor(
    private readonly encounters: ClinicalEncounterCreateService,
    private readonly prisma: PrismaService,
    @Inject(CLINICAL_READ_PURPOSE_PORT)
    private readonly purposes: ClinicalReadPurposePort,
  ) {}

  @Post('encounters')
  @ReleaseOperationDisabled(CLINICAL_RELEASE_OPERATION.ENCOUNTER_CREATE)
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ClinicalCreateEncounterDocs()
  @ApiCreatedResponse({ type: ClinicalEncounterCreateResultDto })
  create(
    @Body() dto: ClinicalCreateEncounterDto,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Req() req: ClinicalRequest,
  ): Promise<ClinicalEncounterCreateResultDto> {
    requireIdempotencyKey(key ?? legacyKey);
    return this.encounters.create(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope,
      dto,
    );
  }

  @Get('encounters')
  @ReleaseOperationDisabled(CLINICAL_RELEASE_OPERATION.ENCOUNTER_LIST)
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalListEncountersDocs()
  @ApiOkResponse({ type: ClinicalEncounterPageDto })
  listEncounters(
    @Query() query: ClinicalListEncountersQueryDto,
    @Req() req: ClinicalRequest,
  ): Promise<ClinicalEncounterPageDto> {
    return listClinicalEncounters(
      this.prisma,
      this.purposes,
      readContext(req),
      query,
    );
  }

  @Get('medication-orders')
  @ReleaseOperationDisabled(CLINICAL_RELEASE_OPERATION.MEDICATION_ORDER_LIST)
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ClinicalListMedicationOrdersDocs()
  @ApiOkResponse({ type: ClinicalMedicationOrderPageDto })
  listMedicationOrders(
    @Query() query: ClinicalListMedicationOrdersQueryDto,
    @Req() req: ClinicalRequest,
  ): Promise<ClinicalMedicationOrderPageDto> {
    return listClinicalMedicationOrders(
      this.prisma,
      this.purposes,
      readContext(req),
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
