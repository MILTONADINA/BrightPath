import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  AssignTertiaryInvigilatorDto,
  CreateExamVenueDto,
} from './dto/university-exams.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * Tertiary exam venues + invigilators. Split out of UniversityExamsController
 * to honour the controller god-files limit. Route paths under
 * /university/exams/* and role decorators are identical to the originals.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamVenuesController {
  constructor(private readonly venues: UniversityExamVenuesService) {}

  // ---- Venues ----
  @Get('venues')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List tertiary exam venues' })
  @ApiResponse({ status: 200, description: 'Venues returned' })
  listVenues(@Req() req: RoleScopedRequest) {
    return this.venues.listVenues(universityAuthorizationContext(req));
  }

  @Post('venues')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tertiary exam venue' })
  @ApiResponse({ status: 201, description: 'Venue created' })
  createVenue(@Body() dto: CreateExamVenueDto, @Req() req: RoleScopedRequest) {
    return this.venues.createVenue(universityAuthorizationContext(req), dto);
  }

  // ---- Invigilators ----
  @Post('invigilators')
  @Roles(...EXAM_ADMIN_ROLES)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Assign an invigilator to a tertiary exam slot' })
  @ApiResponse({ status: 201, description: 'Invigilator assigned' })
  @ApiResponse({ status: 409, description: 'Already assigned' })
  assignInvigilator(
    @Body() dto: AssignTertiaryInvigilatorDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.venues.assignInvigilator(
      universityAuthorizationContext(req),
      dto,
    );
  }
}
