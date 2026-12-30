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
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from './supabase.guard';
import { RecentReauthGuard } from './recent-reauth.guard';
import {
  PrincipalCapabilityGuard,
  PrincipalOperation,
  type PrincipalActorRequest,
  principalActorOf,
} from './principal-capabilities.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { listExitFences, readExitFence } from './principal-exit-read.helper';
import {
  PrincipalCapabilitiesComposeCustomRoleDto,
  PrincipalCapabilitiesExitFenceDto,
  PrincipalCapabilitiesExitListQueryDto,
  PrincipalCapabilitiesOrganizationQueryDto,
  PrincipalCapabilitiesPermissionCheckDto,
} from './dto/principal-capabilities.dto';
import * as S from './principal-access.controller.swagger';

/** Permission explanations, custom role composition and exit fences (FEATURE-30). */
@ApiTags('Access - Administration')
@ApiBearerAuth('supabase-jwt')
@Controller('access')
@UseGuards(SupabaseGuard, PrincipalCapabilityGuard)
export class PrincipalAccessController {
  constructor(
    private readonly admin: PrincipalAccessAdminService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('permissions/check')
  @HttpCode(200)
  @PrincipalOperation('access.grant.read', 'self')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation(S.CHECK_OPERATION)
  @ApiResponse(S.CHECK_200)
  check(
    @Req() req: PrincipalActorRequest,
    @Body() dto: PrincipalCapabilitiesPermissionCheckDto,
  ) {
    return this.admin.check(principalActorOf(req), dto);
  }

  @Get('custom-roles/options')
  @PrincipalOperation('access.custom_role.compose', 'query')
  @ApiOperation(S.COMPOSER_OPTIONS_OPERATION)
  @ApiResponse(S.COMPOSER_OPTIONS_200)
  @ApiResponse(S.COMPOSER_OPTIONS_404)
  composerOptions(
    @Req() req: PrincipalActorRequest,
    @Query() query: PrincipalCapabilitiesOrganizationQueryDto,
  ) {
    return this.admin.composerOptions(
      principalActorOf(req),
      query.organization_id,
    );
  }

  @Post('custom-roles')
  @PrincipalOperation('access.custom_role.compose', 'body')
  @UseGuards(RecentReauthGuard)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(S.COMPOSE_OPERATION)
  @ApiResponse(S.COMPOSE_201)
  @ApiResponse(S.COMPOSE_422)
  compose(
    @Req() req: PrincipalActorRequest,
    @Body() dto: PrincipalCapabilitiesComposeCustomRoleDto,
  ) {
    return this.admin.compose(principalActorOf(req), dto);
  }

  @Post('exits')
  @PrincipalOperation('access.exit.fence', 'body')
  @UseGuards(RecentReauthGuard)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation(S.SCHEDULE_EXIT_OPERATION)
  @ApiResponse(S.SCHEDULE_EXIT_201)
  scheduleExit(
    @Req() req: PrincipalActorRequest,
    @Body() dto: PrincipalCapabilitiesExitFenceDto,
  ) {
    return this.admin.scheduleExit(principalActorOf(req), dto);
  }

  @Get('exits')
  @PrincipalOperation('access.exit.read', 'query')
  @ApiOperation(S.LIST_EXITS_OPERATION)
  @ApiResponse(S.LIST_EXITS_200)
  async listExits(
    @Req() req: PrincipalActorRequest,
    @Query() query: PrincipalCapabilitiesExitListQueryDto,
  ) {
    const actor = principalActorOf(req);
    return listExitFences(
      this.prisma,
      { tenantId: actor.tenantId, organizationId: query.organization_id },
      query,
    );
  }

  @Get('exits/:id')
  @PrincipalOperation('access.exit.read', 'query')
  @ApiOperation(S.READ_EXIT_OPERATION)
  @ApiResponse(S.READ_EXIT_200)
  @ApiResponse(S.READ_EXIT_404)
  async readExit(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PrincipalCapabilitiesOrganizationQueryDto,
  ) {
    const actor = principalActorOf(req);
    return readExitFence(
      this.prisma,
      { tenantId: actor.tenantId, organizationId: query.organization_id },
      id,
    );
  }
}
