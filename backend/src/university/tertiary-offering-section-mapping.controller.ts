import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOfferingSectionMappingDto,
  MappingChoicePageView,
  MappingPageQueryDto,
  EndOfferingSectionMappingDto,
  OfferingSectionMappingPageView,
  OfferingSectionMappingView,
} from './dto/tertiary-offering-section-mapping.dto';
import { OfferingSectionMappingGuard } from './tertiary-offering-section-mapping.guard';
import {
  offeringChoices,
  sectionChoices,
} from './university-offering-section-mapping-choices.helper';
import { UniversityOfferingSectionMappingService } from './university-offering-section-mapping.service';

const actorOf = (req: RoleScopedRequest) => ({
  tenantId: requestTenantId(req),
  userId: requestGrantPrincipalId(req),
});

/** Feature 89 FR-021: which class section a course offering is taught in. */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'No named grant, or support session' })
@ApiResponse({ status: 404, description: 'Not found in this school' })
@Controller('tertiary/offering-section-mappings')
@UseGuards(SupabaseGuard, OfferingSectionMappingGuard)
export class TertiaryOfferingSectionMappingController {
  constructor(
    private readonly service: UniversityOfferingSectionMappingService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List the mappings in force of one school (FR-021)',
  })
  @ApiResponse({ status: 200, type: OfferingSectionMappingPageView })
  list(@Query() query: MappingPageQueryDto, @Req() req: RoleScopedRequest) {
    return this.service.list(actorOf(req).tenantId, query);
  }

  @Get('offerings')
  @ApiOperation({ summary: 'List the offerings that can be mapped (FR-021)' })
  @ApiResponse({ status: 200, type: MappingChoicePageView })
  offerings(
    @Query() query: MappingPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return offeringChoices(this.prisma, actorOf(req).tenantId, query);
  }

  @Get('class-sections')
  @ApiOperation({
    summary: 'List the class sections that can be mapped (FR-021)',
  })
  @ApiResponse({ status: 200, type: MappingChoicePageView })
  classSections(
    @Query() query: MappingPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return sectionChoices(this.prisma, actorOf(req).tenantId, query);
  }

  @Post()
  @ApiOperation({
    summary: 'Map an offering to a class section (FR-021)',
  })
  @ApiResponse({ status: 201, type: OfferingSectionMappingView })
  @ApiResponse({ status: 409, description: 'Already mapped or reused intent' })
  create(
    @Body() dto: CreateOfferingSectionMappingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.create(actorOf(req), dto);
  }

  @Post(':id/end')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'End a mapping; a repeat answers it (FR-021)' })
  @ApiResponse({ status: 200, type: OfferingSectionMappingView })
  end(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EndOfferingSectionMappingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.end(actorOf(req), id, dto);
  }
}
