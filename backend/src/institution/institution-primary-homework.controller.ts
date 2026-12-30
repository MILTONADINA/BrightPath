import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  grantedSchoolScope,
  InstitutionLevelRead,
} from './institution-level-grant';
import { InstitutionPrimaryHomeworkService } from './services/institution-primary-homework.service';
import { CreatePrimaryHomeworkDto } from './dto/create-primary-homework.dto';

/** Primary-phase homework CRUD and exam-prep modules (tenant-scoped). */
@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionPrimaryHomeworkController {
  constructor(private readonly service: InstitutionPrimaryHomeworkService) {}

  @Get('primary/homework')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @InstitutionLevelRead('primary')
  @ApiOperation({ summary: 'List primary homework assignments' })
  listHomework(
    @Req() req: RoleScopedRequest,
    @Query('classId') classId?: string,
    @Query('status') status?: string,
  ) {
    return this.service.listHomework(
      req.user.sub,
      classId,
      status,
      ...grantedSchoolScope(req),
    );
  }

  @Post('primary/homework')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a primary homework assignment' })
  createHomework(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePrimaryHomeworkDto,
  ) {
    return this.service.createHomework(req.user.sub, dto);
  }

  @Get('primary/exam-prep')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'List exam-prep modules by exam type' })
  examPrep(
    @Req() req: AuthenticatedRequest,
    @Query('examType') examType?: string,
  ) {
    return this.service.examPrep(req.user.sub, examType);
  }
}
