import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateRoleContextDto,
  UpdateRoleContextDto,
} from './dto/role-context.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Role Contexts CRUD Controller
 */
@ApiTags('Auth - Roles')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class RolesContextsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get all role contexts for the tenant
   */
  @Get('contexts')
  @ApiOperation({ summary: 'Get all role contexts for the tenant' })
  @Roles(UserRole.ADMIN)
  async getAllContexts(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;
    return this.prisma.user_roles.findMany({
      where: tenantId ? { tenant_id: tenantId } : undefined,
      orderBy: { created_at: 'desc' },
      take: 200,
    });
  }

  /**
   * Create a new role context
   */
  @Post('contexts')
  @ApiOperation({ summary: 'Create a new role context' })
  @Roles(UserRole.ADMIN)
  async createRoleContext(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateRoleContextDto,
  ) {
    return this.prisma.user_roles.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id || data.tenant_id,
      } as unknown as Prisma.user_rolesUncheckedCreateInput,
    });
  }

  /**
   * Update a role context
   */
  @Patch('contexts/:id')
  @ApiOperation({ summary: 'Update a role context' })
  @Roles(UserRole.ADMIN)
  async updateRoleContext(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRoleContextDto,
  ) {
    return this.prisma.user_roles.update({
      where: { id },
      data: data as unknown as Prisma.user_rolesUpdateInput,
    });
  }

  /**
   * Delete a role context
   */
  @Delete('contexts/:id')
  @ApiOperation({ summary: 'Delete a role context' })
  @Roles(UserRole.ADMIN)
  async deleteRoleContext(@Param('id', ParseUUIDPipe) id: string) {
    return this.prisma.user_roles.delete({
      where: { id },
    });
  }
}
