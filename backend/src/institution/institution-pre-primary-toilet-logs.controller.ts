import {
  Controller,
  Get,
  Post,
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
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { PrePrimaryService } from './services/pre-primary.service';
import { RecordToiletLogDto } from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionPrePrimaryToiletLogsController {
  constructor(private readonly prePrimaryService: PrePrimaryService) {}

  @Get('pre-primary/students/:studentId/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get toilet training logs for a student' })
  @ApiResponse({
    status: 200,
    description: 'Toilet logs returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getToiletTrainingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.prePrimaryService.getToiletLogs(
      req.user.sub,
      studentId,
      startDate,
      endDate,
    );
  }

  @Post('pre-primary/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record a toilet training log' })
  @ApiResponse({ status: 201, description: 'Toilet log recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordToiletTrainingLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordToiletLogDto,
  ) {
    return this.prePrimaryService.recordToiletLog(req.user.sub, data);
  }
}
