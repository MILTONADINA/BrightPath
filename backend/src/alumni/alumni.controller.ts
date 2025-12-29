import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniController {
  constructor(private readonly alumniService: AlumniService) {}

  // ========== ALUMNI ==========
  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createAlumni(
    @Body() data: Prisma.alumniUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.alumniService.createAlumni({ ...data, tenant_id: tenantId });
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAllAlumni(
    @Req() req: Request,
    @Query('graduationYear') graduationYear?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAllAlumni(tenantId, {
      graduationYear: graduationYear ? parseInt(graduationYear) : undefined,
      search,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAlumni(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAlumniById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateAlumni(
    @Param('id') id: string,
    @Body() data: Prisma.alumniUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateAlumni(id, tenantId, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  deleteAlumni(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteAlumni(id, tenantId);
  }

  @Post('convert/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  convertToAlumni(
    @Param('studentId') studentId: string,
    @Body() data: { graduationYear: number },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.convertToAlumni(
      studentId,
      tenantId,
      data.graduationYear,
    );
  }

  // ========== EMPLOYMENT ==========
  @Post(':alumniId/employment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  addEmployment(
    @Param('alumniId') alumniId: string,
    @Body()
    data: Omit<Prisma.alumni_employmentUncheckedCreateInput, 'alumni_id'>,
  ) {
    // Note: alumni_employment doesn't have tenant_id in schema - it's via alumni relation
    return this.alumniService.addEmployment({
      ...data,
      alumni_id: alumniId,
    } as Prisma.alumni_employmentUncheckedCreateInput);
  }

  @Patch('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateEmployment(
    @Param('id') id: string,
    @Body() data: Prisma.alumni_employmentUncheckedUpdateInput,
  ) {
    return this.alumniService.updateEmployment(id, data);
  }

  @Delete('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  deleteEmployment(@Param('id') id: string) {
    return this.alumniService.deleteEmployment(id);
  }

  // ========== CONTRIBUTIONS ==========
  @Post(':alumniId/contributions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  addContribution(
    @Param('alumniId') alumniId: string,
    @Body() data: Prisma.alumni_contributionsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.alumniService.addContribution({
      ...data,
      alumni_id: alumniId,
      tenant_id: tenantId,
    });
  }

  @Get('contributions/all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findContributions(
    @Req() req: Request,
    @Query('alumniId') alumniId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findContributions(tenantId, {
      alumniId,
      type,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  // ========== EVENTS ==========
  @Post('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createEvent(
    @Body() data: Prisma.alumni_eventsUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.alumniService.createEvent({ ...data, tenant_id: tenantId });
  }

  @Get('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAllEvents(@Req() req: Request, @Query('upcoming') upcoming?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAllEvents(tenantId, {
      upcoming: upcoming === 'true',
    });
  }

  @Get('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findEvent(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findEventById(id, tenantId);
  }

  @Patch('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateEvent(
    @Param('id') id: string,
    @Body() data: Prisma.alumni_eventsUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateEvent(id, tenantId, data);
  }

  @Delete('events/:id')
  @Roles(UserRole.ADMIN)
  deleteEvent(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteEvent(id, tenantId);
  }

  // ========== EVENT REGISTRATIONS ==========
  @Post('events/:eventId/register')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  registerForEvent(
    @Param('eventId') eventId: string,
    @Body() data: { alumniId: string },
  ) {
    return this.alumniService.registerForEvent(data.alumniId, eventId);
  }

  @Post('registrations/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  cancelRegistration(@Param('id') id: string) {
    return this.alumniService.cancelEventRegistration(id);
  }

  @Post('registrations/:id/attend')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  markAttendance(@Param('id') id: string) {
    return this.alumniService.markAttendance(id);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.getAlumniStats(tenantId);
  }
}
