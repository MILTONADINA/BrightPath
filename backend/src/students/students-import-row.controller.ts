import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ImportStudentRowDto } from './dto/import-student-row.dto';
import { StudentsImportRowService } from './students-import-row.service';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsImportRowController {
  constructor(private readonly service: StudentsImportRowService) {}

  @Post('import-row')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Create one student through canonical import rules',
  })
  create(@Body() dto: ImportStudentRowDto, @Req() req: Request) {
    return this.service.create(dto, requireActorId(req.user?.sub));
  }
}
