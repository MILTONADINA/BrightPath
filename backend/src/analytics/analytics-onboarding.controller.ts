import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  UnauthorizedException,
  NotFoundException,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import {
  OnboardingStateDto,
  OnboardingStatsDto,
} from './dto/analytics-onboarding-response.dto';
import { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { OnboardingCaller } from './onboarding-event-write.helper';
import { CurrentUser } from '../auth/current-user.decorator';

type OnboardingUser = { userId: string; sub?: string; tenant_id?: string };

const callerOf = (user: OnboardingUser): OnboardingCaller => {
  // Same precedence as SupabaseGuard (`sub` first) so identities cannot diverge.
  const userId = user.sub ?? user.userId;
  if (!userId) {
    throw new UnauthorizedException('Authenticated user context required');
  }
  return { userId, tenantId: user.tenant_id };
};

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsOnboardingController {
  constructor(
    private readonly statsService: StatsService,
    private readonly stateService: AnalyticsOnboardingStateService,
  ) {}

  @Get('onboarding/stats')
  @ApiOperation({ summary: 'Get onboarding statistics' })
  @ApiResponse({
    status: 200,
    description: 'Success',
    type: OnboardingStatsDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getOnboardingStats(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    // An empty id would resolve to an empty tenant; fail closed instead.
    if (!user.userId) {
      throw new UnauthorizedException('Authenticated user context required');
    }
    return this.statsService.getOnboardingStats(
      user.userId,
      analyticsAccessContext(req),
    );
  }

  @Get('onboarding/incomplete')
  @ApiOperation({ summary: 'Get incomplete onboarding status' })
  @ApiResponse({
    status: 200,
    description: 'The caller incomplete onboarding state',
    type: OnboardingStateDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @ApiResponse({
    status: 404,
    description: 'The caller has no incomplete onboarding state',
  })
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getIncompleteOnboarding(@CurrentUser() user: OnboardingUser) {
    return this.stateService.findIncomplete(callerOf(user)).then((state) => {
      // 200 always carries an OnboardingStateDto; "none" is a typed 404, never
      // a null/empty 200 that a strict generated client cannot decode.
      if (!state) throw new NotFoundException('No incomplete onboarding state');
      return state;
    });
  }

  @Post('onboarding/state')
  @ApiOperation({ summary: 'Create onboarding state' })
  @ApiResponse({
    status: 201,
    description: 'Created successfully',
    type: OnboardingStateDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid onboarding state' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Tenant context required' })
  @ApiResponse({ status: 409, description: 'State owned by another scope' })
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  createOnboardingState(
    @CurrentUser() user: OnboardingUser,
    @Body() data: CreateOnboardingStateDto,
  ) {
    return this.stateService.upsert(callerOf(user), data);
  }
}
