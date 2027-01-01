import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import {
  InstitutionRulesRegulatorVersionDto,
  InstitutionRulesVocabularyVersionDto,
} from './dto/institution-rules-tvet.dto';
import {
  InstitutionRulesRegulatorPageDto,
  InstitutionRulesRegulatorVersionResponseDto,
  InstitutionRulesVocabularyPageDto,
  InstitutionRulesVocabularyVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import { InstitutionRulesRegulatorService } from './institution-rules-regulator.service';
import {
  InstitutionRulesRequest,
  rulesContextOf,
} from './institution-rules-scope.helper';
import { InstitutionRulesVocabularyService } from './institution-rules-vocabulary.service';
import { SingleWriterVersionRefusedGuard } from './institution-rules-single-writer.guard';
import * as docs from './institution-rules-accreditors.swagger';
import * as routes from './institution-rules-accreditors-routes.helper';

/** Feature 62 FR-006 accreditor vocabularies and FR-007 regulator authority versions. */
@ApiTags('Institution rules (TVET authorities)')
@ApiForbiddenResponse({ description: 'INSTITUTION.RULES_CAPABILITY.REQUIRED' })
@ApiNotFoundResponse(docs.CONTROLLER_NOT_FOUND)
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesAccreditorsController {
  constructor(
    private readonly vocabularies: InstitutionRulesVocabularyService,
    private readonly regulators: InstitutionRulesRegulatorService,
  ) {}

  @Post('accreditors/:id/vocabulary-versions')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.version')
  @UseGuards(SingleWriterVersionRefusedGuard)
  @ApiOperation(docs.APPEND_VOCABULARY_OP)
  @ApiParam(docs.APPEND_VOCABULARY_PARAM)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse(docs.APPEND_VOCABULARY_CREATED)
  @ApiConflictResponse(docs.APPEND_VOCABULARY_CONFLICT)
  @ApiUnprocessableEntityResponse(docs.APPEND_VOCABULARY_UNPROCESSABLE)
  appendVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) accreditorId: string,
    @Body() dto: InstitutionRulesVocabularyVersionDto,
  ): Promise<InstitutionRulesVocabularyVersionResponseDto> {
    return routes.appendVocabulary(this.vocabularies, req, accreditorId, dto);
  }

  @Get('accreditors/:id/vocabulary-versions')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.read')
  @ApiOperation(docs.LIST_VOCABULARY_OP)
  @ApiParam(docs.LIST_VOCABULARY_PARAM)
  @ApiOkResponse(docs.LIST_VOCABULARY_OK)
  listVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) accreditorId: string,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesVocabularyPageDto> {
    return this.vocabularies.listForAccreditor(
      rulesContextOf(req, query.organization_id),
      accreditorId,
      query,
    );
  }

  @Get('accreditor-vocabulary-versions')
  @RequireInstitutionRulesCapability('tvet.accreditor_vocabulary.read')
  @ApiOperation(docs.LIST_ALL_VOCABULARY_OP)
  @ProjectedResponse(InstitutionRulesVocabularyPageDto)
  listAllVocabulary(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesVocabularyPageDto> {
    return this.vocabularies.listAll(
      rulesContextOf(req, query.organization_id),
      query,
    );
  }

  @Post('regulators/:id/authority-versions')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.version')
  @UseGuards(SingleWriterVersionRefusedGuard)
  @ApiOperation(docs.APPEND_REGULATOR_OP)
  @ApiParam(docs.APPEND_REGULATOR_PARAM)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse(docs.APPEND_REGULATOR_CREATED)
  @ApiConflictResponse(docs.APPEND_REGULATOR_CONFLICT)
  appendRegulator(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) regulatorId: string,
    @Body() dto: InstitutionRulesRegulatorVersionDto,
  ): Promise<InstitutionRulesRegulatorVersionResponseDto> {
    return routes.appendRegulator(this.regulators, req, regulatorId, dto);
  }

  @Get('regulator-authority-versions')
  @RequireInstitutionRulesCapability('tvet.regulator_authority.read')
  @ApiOperation(docs.LIST_REGULATORS_OP)
  @ProjectedResponse(InstitutionRulesRegulatorPageDto)
  listRegulators(
    @Req() req: InstitutionRulesRequest,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesRegulatorPageDto> {
    return this.regulators.listAll(
      rulesContextOf(req, query.organization_id),
      query,
    );
  }
}
