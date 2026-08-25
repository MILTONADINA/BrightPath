import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscEnrollmentHistoryService } from './misc-enrollment-history.service';
import {
  ExitEnrollmentDto,
  RepeatEnrollmentDto,
  TransferEnrollmentDto,
} from './dto/misc-enrollment.dto';

@ApiTags('Academic Enrollment')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/enrollment')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscEnrollmentHistoryController {
  constructor(private readonly service: MiscEnrollmentHistoryService) {}

  @Post('transfer')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.REGISTRAR,
  )
  @ApiOperation({ summary: 'Transfer a student to a new class' })
  transfer(
    @Body() dto: TransferEnrollmentDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.transfer(user.sub, dto);
  }

  @Post('repeat')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.REGISTRAR,
  )
  @ApiOperation({ summary: 'Mark a student as repeating their current class' })
  repeat(
    @Body() dto: RepeatEnrollmentDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.repeat(user.sub, dto);
  }

  @Post('exit')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.REGISTRAR,
  )
  @ApiOperation({ summary: 'Exit / graduate a student from a class' })
  exit(@Body() dto: ExitEnrollmentDto, @CurrentUser() user: { sub: string }) {
    return this.service.exit(user.sub, dto);
  }

  @Get('history/student/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get class-placement history for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  historyForStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.historyForStudent(user.sub, studentId);
  }

  @Get('history/class/:classId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get class-placement history for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  historyForClass(
    @Param('classId', ParseUUIDPipe) classId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.historyForClass(user.sub, classId);
  }

  @Get('current/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get the current open enrollment for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  currentForStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.currentForStudent(user.sub, studentId);
  }
}
