import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  TVET_COMPETENCY_ROUTE_ROLES,
  tvetCompetencyRequest,
} from './competency/tvet-competency-controller.helper';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import {
  AdmitsNamedProducer,
  TvetProducerNamedGuard,
} from './competency/tvet-producer-named.guard';
import {
  TvetInvalidationChoicesQueryDto,
  TvetInvalidationChoicesView,
  TvetRuleChoicesQueryDto,
  TvetRuleChoicesView,
  TvetVoidedResultsQueryDto,
  TvetVoidedResultsView,
} from './dto/tvet-producer-choices.dto';

/** J160/J162: the lists the request forms and reviews read, for named people. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard, TvetProducerNamedGuard)
export class TvetProducerChoicesController {
  constructor(private readonly service: TvetGovernedProducersService) {}

  @Get('competency-rule-choices')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_rule_versions', { always: true })
  @ApiOperation({ summary: 'Lists for drafting a competency rule version' })
  @ProjectedResponse(TvetRuleChoicesView)
  rules(
    @Query() query: TvetRuleChoicesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.ruleChoices(
      tenantId,
      query.organization_id,
      actor,
      query.programme_id,
    );
  }

  @Get('outcome-invalidation-choices')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations', { always: true })
  @ApiOperation({ summary: 'Lists for drafting an outcome invalidation' })
  @ProjectedResponse(TvetInvalidationChoicesView)
  invalidations(
    @Query() query: TvetInvalidationChoicesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.invalidationChoices(
      tenantId,
      query.organization_id,
      actor,
      { search: query.search, studentId: query.student_id },
    );
  }

  @Get('outcome-invalidation-requests/:requestId/voided-results')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @AdmitsNamedProducer('competency_outcome_invalidations')
  @ApiOperation({ summary: 'What approving an invalidation request voids' })
  @ProjectedResponse(TvetVoidedResultsView)
  voidedResults(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Query() query: TvetVoidedResultsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.voidedResults(
      tenantId,
      query.organization_id,
      requestId,
      actor,
      { afterId: query.after_id, limit: query.limit },
    );
  }
}
