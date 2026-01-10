import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  Query,
} from '@nestjs/common';
import { Request } from 'express';
import { StaffService } from './staff.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateStaffDto } from './dto/create-staff.dto';

@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Body() data: CreateStaffDto,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.create(
      data,
      req.user?.sub || '',
      req.user?.tenant_id,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN)
  findAll(
    @Query()
    query: {
      page?: string;
      limit?: string;
      isTeachingStaff?: string;
      search?: string;
    },
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.findAll({
      ...query,
      tenantId: req.user?.tenant_id,
      page: query.page ? parseInt(query.page) : 1,
      limit: query.limit ? parseInt(query.limit) : 50,
      isTeachingStaff:
        query.isTeachingStaff === 'true'
          ? true
          : query.isTeachingStaff === 'false'
            ? false
            : undefined,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.staffService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() data: Prisma.staffUpdateInput) {
    return this.staffService.update(id, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.staffService.remove(id);
  }

  @Post('assignments')
  @Roles(UserRole.ADMIN)
  assignSubject(
    @Body()
    data: {
      staffId: string;
      subjectId: string;
      classId: string;
      academicYearId: string;
      isClassTeacher?: boolean;
    },
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffService.assignSubject({
      ...data,
      tenantId: req.user?.tenant_id || '',
    });
  }

  @Delete('assignments/:id')
  @Roles(UserRole.ADMIN)
  removeAssignment(@Param('id') id: string) {
    return this.staffService.removeSubjectAssignment(id);
  }

  @Get(':id/assignments')
  @Roles(UserRole.ADMIN)
  getAssignments(
    @Param('id') id: string,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.staffService.getAssignments(id, academicYearId);
  }
}
