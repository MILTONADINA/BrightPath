import {
  Body,
  Controller,
  Get,
  HttpCode,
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
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { lmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineIdempotencyGuard } from './lms-offline-idempotency.guard';
import { LmsOfflineMediaService } from './lms-offline-media.service';
import {
  LmsOfflineOperationId,
  LmsOfflineProfileGuard,
} from './lms-offline-profile.guard';
import { LmsOfflineQuizService } from './lms-offline-quiz.service';
import {
  LmsOfflineRateLimit,
  LmsOfflineRateLimitGuard,
} from './lms-offline-rate-limit.guard';
import {
  LmsOfflinePrintDto,
  LmsOfflinePrintReceiptDto,
  LmsOfflineQuizPackageQueryDto,
  LmsOfflineRepresentationsDto,
  LmsOfflineRepresentationsQueryDto,
} from './dto/lms-offline-content.dto';

/**
 * Offline quiz package, media representations and print (FR-002, FR-004,
 * FR-008). Denied by the profile guard until a signed profile admits each.
 */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, LmsOfflineProfileGuard, RolesGuard)
export class LmsOfflineContentController {
  constructor(
    private readonly quizzes: LmsOfflineQuizService,
    private readonly media: LmsOfflineMediaService,
  ) {}

  @Get('quizzes/:quizId/offline-package')
  @SkipRoles()
  @LmsOfflineOperationId('lms.offline.quiz.package')
  @LmsOfflineRateLimit('preload')
  @UseGuards(LmsOfflineRateLimitGuard)
  @ApiOperation({
    summary: 'Offline quiz package; unavailable until every proof exists',
  })
  @ApiParam({ name: 'quizId', format: 'uuid' })
  // No 2xx is published: in this build the only bound quiz source is
  // `noOfflineQuizSource`, so every request answers 409 or 404, and feature 69
  // names no package fields ("bounded projection plus manifest"). A success
  // body is published when BPB-LMS-QUIZ-MODEL defines one.
  @ApiResponse({
    status: 409,
    description: 'LMS_OFFLINE.QUIZ.UNAVAILABLE with a connected recovery path',
  })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or not found in scope',
  })
  offlinePackage(
    @Param('quizId', ParseUUIDPipe) quizId: string,
    @Query() query: LmsOfflineQuizPackageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<Record<string, unknown>> {
    return this.quizzes.offlinePackage(
      lmsOfflineActor(req),
      quizId,
      query.organization_id,
    );
  }

  @Get('materials/:materialId/representations')
  @SkipRoles()
  @LmsOfflineOperationId('lms.media.representations.read')
  @ApiOperation({
    summary: 'Measured representations plus the text alternative',
  })
  @ApiParam({ name: 'materialId', format: 'uuid' })
  @ApiOkResponse({ type: LmsOfflineRepresentationsDto })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or not found in scope',
  })
  representations(
    @Param('materialId', ParseUUIDPipe) materialId: string,
    @Query() query: LmsOfflineRepresentationsQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflineRepresentationsDto> {
    return this.media.representations(
      lmsOfflineActor(req),
      materialId,
      query.organization_id,
      query.decoders ?? [],
    );
  }

  @Post('materials/:materialId/print')
  @HttpCode(200)
  @SkipRoles()
  @LmsOfflineOperationId('lms.material.print')
  @UseGuards(LmsOfflineIdempotencyGuard)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Request a printable output under an approved policy',
  })
  @ApiParam({ name: 'materialId', format: 'uuid' })
  @ApiOkResponse({ type: LmsOfflinePrintReceiptDto })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or not found in scope',
  })
  print(
    @Param('materialId', ParseUUIDPipe) materialId: string,
    @Body() dto: LmsOfflinePrintDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflinePrintReceiptDto> {
    return this.media.print(lmsOfflineActor(req), materialId, dto);
  }
}
