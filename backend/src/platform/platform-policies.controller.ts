import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';

/**
 * Policy-template CRUD for `platform`. Split out of PlatformController to honour
 * the controller god-files limit. Route paths, guards, and role decorators are
 * identical to the originals.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformPoliciesController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('policies')
  @ApiOperation({ summary: 'Get policy templates' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async getPolicies(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.platformService.getPolicies(tenantId);
  }

  @Post('policies')
  @ApiOperation({ summary: 'Create a policy' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async createPolicy(@Body() dto: CreatePolicyDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.platformService.createPolicy(tenantId, userId, dto);
  }

  @Patch('policies/:id')
  @ApiOperation({ summary: 'Update a policy' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async updatePolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePolicyDto,
    @Req() req: Request,
  ) {
    return this.platformService.updatePolicy(
      id,
      req.user?.tenant_id ?? '',
      dto,
    );
  }

  @Delete('policies/:id')
  @ApiOperation({ summary: 'Delete a policy' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN)
  async deletePolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.platformService.deletePolicy(id, req.user?.tenant_id ?? '');
  }
}
