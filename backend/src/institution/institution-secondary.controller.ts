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
  Request,
  ParseUUIDPipe,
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
import { SecondaryService } from './services/secondary.service';
import {
  AppointPrefectDto,
  AssignPrefectDutyDto,
  CreateSubjectCombinationDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionSecondaryController {
  constructor(private readonly secondaryService: SecondaryService) {}

  @Get('secondary/form-streams')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get form streams' })
  @ApiResponse({
    status: 200,
    description: 'Form streams returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getFormStreams(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getFormStreams(req.user.sub);
  }

  @Get('secondary/form-rankings')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get form rankings' })
  @ApiResponse({
    status: 200,
    description: 'Form rankings returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getFormRankings(
    @Request() req: AuthenticatedRequest,
    @Query('academic_year_id') academicYearId?: string,
    @Query('term') term?: number,
    @Query('form') form?: number,
    @Query('stream') stream?: string,
  ) {
    return this.secondaryService.getFormRankings(
      req.user.sub,
      form,
      stream,
      term,
      academicYearId,
    );
  }

  @Get('secondary/subject-combinations')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get subject combinations' })
  @ApiResponse({
    status: 200,
    description: 'Subject combinations returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjectCombinations(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getSubjectCombinations(req.user.sub);
  }

  @Post('secondary/subject-combinations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a subject combination' })
  @ApiResponse({
    status: 201,
    description: 'Subject combination created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createSubjectCombination(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateSubjectCombinationDto,
  ) {
    return this.secondaryService.createSubjectCombination(req.user.sub, data);
  }

  @Get('secondary/prefect-board')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get prefect board' })
  @ApiResponse({
    status: 200,
    description: 'Prefect board returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrefectBoard(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getPrefectBoard(req.user.sub);
  }

  @Post('secondary/prefect-board')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Appoint a prefect' })
  @ApiResponse({ status: 201, description: 'Prefect appointed successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  appointPrefect(
    @Request() req: AuthenticatedRequest,
    @Body() data: AppointPrefectDto,
  ) {
    return this.secondaryService.appointPrefect(req.user.sub, data);
  }

  @Delete('secondary/prefect-board/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove a prefect' })
  @ApiResponse({ status: 200, description: 'Prefect removed successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Prefect not found' })
  removePrefect(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.secondaryService.removePrefect(req.user.sub, id);
  }

  @Get('secondary/prefect-duty-roster')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get prefect duty roster' })
  @ApiResponse({
    status: 200,
    description: 'Duty roster returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrefectDutyRoster(@Request() req: AuthenticatedRequest) {
    return this.secondaryService.getPrefectDutyRoster(req.user.sub);
  }

  @Post('secondary/prefect-duty-roster')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a prefect duty' })
  @ApiResponse({
    status: 201,
    description: 'Prefect duty assigned successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  assignPrefectDuty(
    @Request() req: AuthenticatedRequest,
    @Body() data: AssignPrefectDutyDto,
  ) {
    return this.secondaryService.assignPrefectDuty(req.user.sub, data);
  }
}
