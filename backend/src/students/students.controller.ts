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
  Request,
} from '@nestjs/common';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  create(
    @Body() data: CreateStudentDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.studentsService.create(data, req.user.sub);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll(@Request() req: { user: { sub: string } }, @Query() query: any) {
    const { search, status, class_id, page = 1, limit = 20 } = query;
    return this.studentsService.findAll({
      userId: req.user.sub,
      search,
      status,
      classId: class_id,
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100), // Cap at 100
    });
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getStats(@Request() req: { user: { sub: string } }) {
    return this.studentsService.getStats(req.user.sub);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findOne(@Param('id') id: string, @Request() req: { user: { sub: string } }) {
    return this.studentsService.findOne(id, req.user.sub);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  update(
    @Param('id') id: string, 
    @Body() data: Prisma.studentsUpdateInput,
    @Request() req: { user: { sub: string } }
  ) {
    return this.studentsService.update(id, data, req.user.sub);
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  updateStatus(
    @Param('id') id: string,
    @Body() data: { status: string },
    @Request() req: { user: { sub: string } }
  ) {
    return this.studentsService.updateStatus(id, data.status, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string, @Request() req: { user: { sub: string } }) {
    return this.studentsService.remove(id, req.user.sub);
  }
}
