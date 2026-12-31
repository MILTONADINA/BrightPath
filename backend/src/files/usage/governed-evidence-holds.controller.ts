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
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  GovernedRequest,
  IdempotencyKey,
  SCHOOL_ROUTE_ROLES,
  SchoolPageQueryDto,
  SchoolPublishDto,
  schoolActor,
} from '../../release-control/governed/governed-http';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  GovernedPageDto,
  GovernedViewDto,
} from '../../release-control/governed/governed.responses';
import { DraftEvidenceHoldDto } from './dto/governed-evidence-holds.dto';
import { EvidenceHoldsService } from './governed-evidence-holds.service';

/** Feature 55 GR-07/GR-10: school routes; tenant and school are verified. */
@ApiTags('Evidence Holds')
@ApiBearerAuth('supabase-jwt')
@Controller('evidence-holds')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SCHOOL_ROUTE_ROLES)
export class EvidenceHoldsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: EvidenceHoldsService,
  ) {}

  @Get()
  @ProjectedResponse(GovernedPageDto)
  @ApiOperation({ summary: 'List evidence hold versions of a school' })
  async list(@Req() req: GovernedRequest, @Query() query: SchoolPageQueryDto) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      query.organizationId,
    );
    return this.service.list(scope, actorId, query);
  }

  @Post('drafts')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Draft a hold or a release' })
  async draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Body() dto: DraftEvidenceHoldDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      dto.organizationId,
    );
    return this.service.draft(scope, actorId, intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted hold or release' })
  async publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: SchoolPublishDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      dto.organizationId,
    );
    return this.service.publish(scope, actorId, intentId, draftId);
  }
}
