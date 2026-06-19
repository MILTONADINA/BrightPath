import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClassesService } from './classes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * ClassesSubjectsController — subjects taught in a class section.
 * Split from ClassesController to respect controller line limits.
 */
@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@Controller('classes')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClassesSubjectsController {
  constructor(private readonly classesService: ClassesService) {}

  @Get(':id/subjects')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'List subjects for a class section' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Subjects returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.classesService.getSubjects(id, req.user?.tenant_id ?? '');
  }
}
