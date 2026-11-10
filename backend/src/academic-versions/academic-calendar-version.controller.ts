import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import {
  CreateCalendarDraftDto,
  ListCalendarVersionsQueryDto,
  PublishCalendarDto,
} from './dto/calendar-version.dto';
import { ACADEMIC_VERSION_WRITE_ROLES } from './academic-version-intent.helper';

/** Academic calendar versions: draft, publish, list (BP-ACADEMIC-CALENDAR-001). */
@ApiTags('Academic Versions')
@ApiBearerAuth('supabase-jwt')
@Controller('academic-versions/calendars')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicCalendarVersionController {
  constructor(private readonly service: AcademicCalendarVersionService) {}

  @Post()
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'Create a calendar draft (new version) for a school year',
  })
  @ApiCreatedResponse({ description: 'Draft calendar version with its terms' })
  @ApiConflictResponse({ description: 'Intent reuse conflict or term overlap' })
  createDraft(
    @Body() dto: CreateCalendarDraftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createDraft(req.user.sub, dto);
  }

  @Post(':id/publish')
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'Publish a calendar draft and supersede the published calendar',
  })
  @ApiOkResponse({ description: 'Published calendar version' })
  @ApiNotFoundResponse({ description: 'Calendar not found in this school' })
  @ApiConflictResponse({
    description: 'Not a draft, no terms, or intent conflict',
  })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishCalendarDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.publish(req.user.sub, id, dto);
  }

  @Get()
  @Roles(...ACADEMIC_VERSION_WRITE_ROLES)
  @ApiOperation({
    summary: 'List calendar versions for a school year (max 100 per page)',
  })
  @ApiOkResponse({ description: 'Paginated calendar version history' })
  list(
    @Query() query: ListCalendarVersionsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.list(req.user.sub, query);
  }
}
