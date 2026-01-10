import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';

@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(
    @Body() createAssignmentDto: CreateAssignmentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? ''; // Or resolve user_id via service if needed
    return this.assignmentsService.create(
      createAssignmentDto,
      tenantId,
      userId,
    );
  }

  @Get()
  findAll(
    @Query('courseId') courseId: string,
    @Query('classId') classId: string,
    @Query('termId') termId: string,
    @Query('status') status: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.assignmentsService.findAll(
      tenantId,
      courseId,
      classId,
      termId,
      status,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.assignmentsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  update(
    @Param('id') id: string,
    @Body() updateAssignmentDto: UpdateAssignmentDto,
  ) {
    return this.assignmentsService.update(id, updateAssignmentDto);
  }

  @Patch(':id/publish')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  publish(@Param('id') id: string) {
    return this.assignmentsService.publish(id);
  }

  @Patch(':id/close')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  close(@Param('id') id: string) {
    return this.assignmentsService.close(id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  remove(@Param('id') id: string) {
    return this.assignmentsService.remove(id);
  }
}
