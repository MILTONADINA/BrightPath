import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  LocalePolicyListQueryDto,
  LocalePolicySchoolQueryDto,
} from './dto/locale-policy-common.dto';
import {
  LocalePolicyCreateLevelStructureDto,
  LocalePolicyLevelStructureDto,
  LocalePolicyLevelStructureInForceDto,
  LocalePolicyLevelStructurePageDto,
  LocalePolicySupersedeLevelStructureDto,
} from './dto/locale-policy-level-structure.dto';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  localePolicyActor,
  requireIntentId,
  type LocalePolicyRequest,
} from './locale-policy-request';
import {
  LocalePolicyRead,
  LocalePolicySchoolRoutes,
  LocalePolicyWrite,
} from './locale-policy-route.decorators';

/**
 * BP-ACADEMIC-LEVEL-001 routes (US-24.1, FR-012), relative to /api/v1. Thin:
 * DTO binding, release admission, capability, intent and Swagger. Writes are
 * throttled at the provisional 30 per minute per principal (LB-34).
 */
@Controller('academic/level-structures')
@LocalePolicySchoolRoutes()
export class LocalePolicyLevelStructureController {
  constructor(private readonly structures: LocalePolicyLevelStructureService) {}

  @Post()
  @LocalePolicyWrite(
    'LOCALE_LEVEL_STRUCTURE_CREATE',
    "Create the school's first level structure version (BP-ACADEMIC-LEVEL-001)",
  )
  @ApiCreatedResponse({ type: LocalePolicyLevelStructureDto })
  @ApiConflictResponse({
    description:
      'LOCALE.STRUCTURE_EXISTS, IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'LOCALE.VARIANT_UNAVAILABLE (unavailable pending its own schema), LOCALE.INSTITUTION_TYPE_MISMATCH',
  })
  create(
    @Request() req: LocalePolicyRequest,
    @Body() dto: LocalePolicyCreateLevelStructureDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyLevelStructureDto> {
    requireIntentId(key, dto.intent_id);
    return this.structures.create(localePolicyActor(req), dto);
  }

  @Post(':id/supersede')
  @LocalePolicyWrite(
    'LOCALE_LEVEL_STRUCTURE_SUPERSEDE',
    'Supersede with a new effective-dated version; the prior version is kept',
  )
  @ApiCreatedResponse({ type: LocalePolicyLevelStructureDto })
  @ApiConflictResponse({
    description: 'LOCALE.STALE_BASE_VERSION, LOCALE.VERSION_NOT_CURRENT',
  })
  supersede(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
    @Body() dto: LocalePolicySupersedeLevelStructureDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LocalePolicyLevelStructureDto> {
    requireIntentId(key, dto.intent_id);
    const actor = localePolicyActor(req);
    return this.structures.supersede(actor, id, school.organization_id, dto);
  }

  @Get()
  @LocalePolicyRead(
    'LOCALE_LEVEL_STRUCTURE_READ',
    "List the school's level structure versions (keyset, max 100)",
  )
  @ApiOkResponse({ type: LocalePolicyLevelStructurePageDto })
  list(
    @Request() req: LocalePolicyRequest,
    @Query() query: LocalePolicyListQueryDto,
  ): Promise<LocalePolicyLevelStructurePageDto> {
    const actor = localePolicyActor(req);
    const { organization_id, limit, after } = query;
    return this.structures.list(actor, organization_id, limit, after);
  }

  @Get('in-force')
  @LocalePolicyRead(
    'LOCALE_LEVEL_STRUCTURE_READ',
    "The level structure version in force on the school's calendar date today (BP-GLOBAL-AC-006)",
  )
  @ProjectedResponse(LocalePolicyLevelStructureInForceDto)
  inForce(
    @Request() req: LocalePolicyRequest,
    @Query() school: LocalePolicySchoolQueryDto,
  ): Promise<LocalePolicyLevelStructureInForceDto> {
    return this.structures.inForceToday(
      localePolicyActor(req),
      school.organization_id,
    );
  }

  @Get(':id')
  @LocalePolicyRead(
    'LOCALE_LEVEL_STRUCTURE_READ',
    'Read one level structure version with its levels',
  )
  @ApiOkResponse({ type: LocalePolicyLevelStructureDto })
  get(
    @Request() req: LocalePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() school: LocalePolicySchoolQueryDto,
  ): Promise<LocalePolicyLevelStructureDto> {
    const actor = localePolicyActor(req);
    return this.structures.get(actor, id, school.organization_id);
  }
}
