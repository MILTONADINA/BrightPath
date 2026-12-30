import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LMS_QUIZ_STAFF_ROLES,
  quizListRefused,
  requireLmsIdempotencyKey,
  type LmsQuizJourneyRequest,
} from './lms-quiz-journey.helper';
import { LmsQuizJourneyPublishService } from './lms-quiz-journey-publish.service';
import { LmsQuizJourneyReadService } from './lms-quiz-journey-read.service';
import { LmsQuizJourneyStaffService } from './lms-quiz-journey-staff.service';
import * as dtos from './dto/lms-quiz-journey.dto';
import * as doc from './lms-quiz-journey.controller.swagger';
import * as routes from './lms-quiz-journey.controller.routes';
import { AdmitsStaffByGrant } from '../auth/role-grants/staff-grant-route';
import { namedSchool } from '../auth/role-grants/staff-route-schools';
import { schoolNotFound } from '../auth/authorization-snapshot.helper';

/**
 * BPB-LMS-QUIZ-JOURNEY staff routes (feature 70), relative to /api/v1. Capability grants are
 * deny-by-default (OWNER-GRANT-001) and the release profile lists none of these operations, so
 * the global ReleaseAdmissionGuard denies them before any domain read.
 */
@ApiTags('LMS Quiz Journey')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse(doc.NOT_FOUND)
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...LMS_QUIZ_STAFF_ROLES)
export class LmsQuizJourneyController {
  constructor(
    private readonly publishing: LmsQuizJourneyPublishService,
    private readonly reads: LmsQuizJourneyReadService,
    private readonly staff: LmsQuizJourneyStaffService,
  ) {}

  @AdmitsStaffByGrant(namedSchool, quizListRefused)
  @Get('quizzes')
  @ApiOperation(doc.LIST_QUIZZES_OPERATION)
  @ApiOkResponse(doc.LIST_QUIZZES_OK)
  listQuizzes(
    @Request() req: LmsQuizJourneyRequest,
    @Query() query: dtos.LmsQuizJourneyListQueryDto,
  ) {
    return routes.listQuizzes(this.reads, req, query);
  }

  @AdmitsStaffByGrant(namedSchool, schoolNotFound)
  @Get('quizzes/:id/attempts')
  @ApiOperation(doc.LIST_ATTEMPTS_OPERATION)
  @ApiOkResponse(doc.LIST_ATTEMPTS_OK)
  listAttempts(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: dtos.LmsQuizJourneyAttemptListQueryDto,
  ) {
    return routes.listAttempts(this.reads, req, id, query);
  }

  @AdmitsStaffByGrant(namedSchool, schoolNotFound)
  @Post('quizzes/:id/publish')
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.PUBLISH_OPERATION)
  @ApiCreatedResponse(doc.PUBLISH_CREATED)
  @ApiUnprocessableEntityResponse(doc.PUBLISH_UNPROCESSABLE)
  @ApiConflictResponse(doc.PUBLISH_CONFLICT)
  publish(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LmsQuizJourneyPublishDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<dtos.LmsQuizJourneyPublicationDto> {
    requireLmsIdempotencyKey(key);
    return routes.publish(this.publishing, req, id, dto);
  }

  @AdmitsStaffByGrant(namedSchool, schoolNotFound)
  @Post('attempts/:id/extensions')
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.EXTEND_OPERATION)
  @ApiCreatedResponse(doc.EXTEND_CREATED)
  @ApiConflictResponse(doc.EXTEND_CONFLICT)
  extend(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LmsQuizJourneyExtensionDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<dtos.LmsQuizJourneyAttemptDto> {
    requireLmsIdempotencyKey(key);
    return routes.extend(this.staff, req, id, dto);
  }

  @AdmitsStaffByGrant(namedSchool, schoolNotFound)
  @Post('attempts/:id/reconcile')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60_000, limit: 10 } })
  @ApiHeader(doc.IDEMPOTENCY_KEY_HEADER)
  @ApiOperation(doc.RECONCILE_OPERATION)
  @ApiOkResponse(doc.RECONCILE_OK)
  reconcile(
    @Request() req: LmsQuizJourneyRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: dtos.LmsQuizJourneyReconcileDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<dtos.LmsQuizJourneyAttemptDto> {
    requireLmsIdempotencyKey(key);
    return routes.reconcile(this.staff, req, id, dto);
  }
}
