import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { SecondaryService } from './services/secondary.service';
import {
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionSecondaryCourseRegController {
  constructor(private readonly secondaryService: SecondaryService) {}

  @Get('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get student subject registrations' })
  @ApiResponse({
    status: 200,
    description: 'Subject registrations returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent/student not linked to this student',
  })
  getStudentSubjectRegistrations(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
  ) {
    return this.secondaryService.getStudentSubjectRegistrations(
      req.user.sub,
      studentId,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Post('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Register for a subject combination' })
  @ApiResponse({
    status: 201,
    description: 'Subject combination registered successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent/student not linked to this student',
  })
  registerSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: RegisterSubjectCombinationDto,
  ) {
    return this.secondaryService.registerSubjectCombination(
      req.user.sub,
      data,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Delete('secondary/course-registrations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Withdraw from a subject combination' })
  @ApiResponse({
    status: 200,
    description: 'Subject combination withdrawn successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  withdrawSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: WithdrawSubjectCombinationDto,
  ) {
    return this.secondaryService.withdrawSubjectCombination(
      req.user.sub,
      data,
      req.authorizedRoles ?? req.userRoles,
    );
  }
}
