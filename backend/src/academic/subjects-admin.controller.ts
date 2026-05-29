import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateSubjectDto, UpdateSubjectDto } from './dto/subject.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Subjects Admin Controller
 * Handles the admin write surface (create/update/delete) for subjects
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsAdminController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a subject
   */
  @Post()
  @ApiOperation({ summary: 'Create a subject' })
  @ApiResponse({ status: 201, description: 'Subject created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @Roles(UserRole.ADMIN)
  async create(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectDto,
  ) {
    return this.prisma.subjects.create({
      data: {
        ...data,
        tenant_id: req.user.tenant_id,
      } as unknown as Prisma.subjectsUncheckedCreateInput,
    });
  }

  /**
   * Update a subject — scoped to the caller's tenant
   */
  @Patch(':id')
  @ApiOperation({ summary: 'Update a subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSubjectDto,
  ) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.updateMany({
      where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
      data: data as unknown as Prisma.subjectsUncheckedUpdateInput,
    });
  }

  /**
   * Delete a subject — scoped to the caller's tenant
   */
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a subject' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subject deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @Roles(UserRole.ADMIN)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id;
    return this.prisma.subjects.deleteMany({
      where: { id, ...(tenantId ? { tenant_id: tenantId } : {}) },
    });
  }
}
