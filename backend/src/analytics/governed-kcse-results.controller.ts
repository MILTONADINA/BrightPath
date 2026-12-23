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
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  GovernedPageQueryDto,
  GovernedRequest,
  IdempotencyKey,
  SCHOOL_ROUTE_ROLES,
  schoolActor,
} from '../release-control/governed/governed-http';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ExamResultPageDto,
  ExamResultViewDto,
} from './dto/governed-kcse-results.responses';
import { DraftKcseResultDto } from './dto/governed-kcse-results.dto';
import { KcseResultsService } from './governed-kcse-results.service';

/** Feature 55 GR-09/GR-10: school routes; tenant and school are verified. */
@ApiTags('National Exam Results')
@ApiBearerAuth('supabase-jwt')
@Controller('schools/:organizationId/kcse-results')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SCHOOL_ROUTE_ROLES)
export class KcseResultsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: KcseResultsService,
  ) {}

  @Get()
  @ProjectedResponse(ExamResultPageDto)
  @ApiOperation({ summary: 'List exam result versions of a school' })
  async list(
    @Req() req: GovernedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: GovernedPageQueryDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      organizationId,
    );
    return this.service.list(scope, actorId, query);
  }

  @Post('drafts')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(ExamResultViewDto, { created: true })
  @ApiOperation({ summary: 'Draft an exam result version' })
  async draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: DraftKcseResultDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      organizationId,
    );
    return this.service.draft(scope, actorId, intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(ExamResultViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted exam result version' })
  async publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      organizationId,
    );
    return this.service.publish(scope, actorId, intentId, draftId);
  }
}
