import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscCourseUnitsImportService } from './misc-course-units-import.service';
import { ImportCourseUnitsDto } from './dto/misc-misc.dto';

@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('imports')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscImportsController {
  constructor(private readonly service: MiscCourseUnitsImportService) {}

  @Post('course-units')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({ summary: 'Bulk-import course units' })
  importCourseUnits(
    @Body() dto: ImportCourseUnitsDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.importUnits(user.sub, dto);
  }
}
