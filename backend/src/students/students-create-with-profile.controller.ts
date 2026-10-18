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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { CreateStudentWithProfileDto } from './dto/create-student-with-profile.dto';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsCreateWithProfileController {
  constructor(private readonly service: StudentsCreateWithProfileService) {}

  @Post('create-with-profile')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({
    summary: 'Create a student + linked guardian (CSV bulk-import path)',
  })
  create(@Body() dto: CreateStudentWithProfileDto, @Req() req: Request) {
    return this.service.create(dto, requireActorId(req.user?.sub));
  }
}
