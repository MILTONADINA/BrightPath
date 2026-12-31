import {
  Controller,
  Get,
  Post,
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
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  grantedSchoolScope,
  InstitutionLevelRead,
} from './institution-level-grant';
import { SecondaryService } from './services/secondary.service';
import { CreateSubjectCombinationDto } from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionSecondaryController {
  constructor(private readonly secondaryService: SecondaryService) {}

  @Get('secondary/form-streams')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @InstitutionLevelRead('secondary')
  @ApiOperation({ summary: 'Get form streams' })
  @ApiResponse({
    status: 200,
    description: 'Form streams returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getFormStreams(@Request() req: RoleScopedRequest) {
    return this.secondaryService.getFormStreams(
      req.user.sub,
      ...grantedSchoolScope(req),
    );
  }

  @Get('secondary/form-rankings')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @InstitutionLevelRead('secondary')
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
  @InstitutionLevelRead('secondary')
  @ApiOperation({ summary: 'Get subject combinations' })
  @ApiResponse({
    status: 200,
    description: 'Subject combinations returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getSubjectCombinations(@Request() req: RoleScopedRequest) {
    return this.secondaryService.getSubjectCombinations(
      req.user.sub,
      ...grantedSchoolScope(req),
    );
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
}
