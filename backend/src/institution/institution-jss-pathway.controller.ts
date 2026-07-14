import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { InstitutionJssPathwayService } from './services/institution-jss-pathway.service';

/** JSS student subject-pathway selection reads (tenant-scoped, student-scoped). */
@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionJssPathwayController {
  constructor(private readonly service: InstitutionJssPathwayService) {}

  @Get('junior-secondary/students/:studentId/pathway')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "A student's current JSS pathway selection" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  studentPathway(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.studentPathway(req.user.sub, studentId);
  }
}
