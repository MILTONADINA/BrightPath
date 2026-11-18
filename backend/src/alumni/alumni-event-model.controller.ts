import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AlumniEventCapabilityGuard,
  RequiresAlumniEventCapability,
} from './alumni-event-capability.guard';
import { alumniEventContext } from './alumni-event-model.helper';
import { AlumniEventOpsRefusals } from './alumni-event-route-merge.helper';
import { rejectClientAudienceQuery } from './alumni-event-publication.helper';
import { AlumniEventOpsNoQueryDto } from './dto/alumni-event-operations.dto';
import { AlumniEventModelService } from './alumni-event-model.service';
import { AlumniEventPublishGrantGuard } from './alumni-event-staff-grant.guard';
import {
  createAlumniEvent,
  getAlumniEvent,
  listAlumniEvents,
  publishAlumniEventVersion,
  updateAlumniEvent,
} from './alumni-event-version.helper';
import {
  AlumniEventCreateDto,
  AlumniEventIntentDto,
  AlumniEventListQueryDto,
  AlumniEventUpdateDto,
} from './dto/alumni-event-model.dto';
import {
  AlumniEventModelPageResponseDto,
  AlumniEventModelViewResponseDto,
} from './dto/alumni-event-model-response.dto';

/** BPB-ALUMNI-EVENT-MODEL FR-001..FR-006: versioned events (capability-gated, deny by default). */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found or outside the caller scope' })
@Controller('alumni')
@UseGuards(SupabaseGuard, AlumniEventCapabilityGuard)
export class AlumniEventModelController {
  constructor(private readonly model: AlumniEventModelService) {}

  @Post('events')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.create')
  @ApiOperation({ summary: 'Create a draft event version (local interval, location and policy references)' })
  @ApiUnprocessableEntityResponse({ description: 'Unresolved reference or disabled provider session' })
  @ApiResponse({ status: 201, description: 'Created' })
  create(@Body() body: AlumniEventCreateDto, @Req() req: RoleScopedRequest) {
    return createAlumniEvent(this.model.deps, alumniEventContext(req), body);
  }

  @Patch('events/:id')
  @RequiresAlumniEventCapability('alumni.event.update')
  @ApiOperation({ summary: 'Append a new event version (CAS on expected_version)' })
  @ApiOkResponse({ type: AlumniEventModelViewResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventUpdateDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelViewResponseDto> {
    return updateAlumniEvent(this.model.deps, alumniEventContext(req), id, body);
  }

  @Post('events/:id/versions/:version/publish')
  @HttpCode(HttpStatus.OK)
  @RequiresAlumniEventCapability('alumni.event.publish')
  @AlumniEventOpsRefusals({ long: { limit: 20, ttl: 60_000 } })
  @UseGuards(AlumniEventPublishGrantGuard)
  @ApiOperation({ summary: 'Publish the exact version; refusals name every missing contract' })
  @ApiUnprocessableEntityResponse({ description: 'Ambiguous local time, unvalidated location or missing policy' })
  @ApiResponse({ status: 200, description: 'OK' })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseIntPipe) version: number,
    @Body() body: AlumniEventIntentDto,
    @Query() query: AlumniEventOpsNoQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    rejectClientAudienceQuery(query);
    return publishAlumniEventVersion(
      this.model.deps,
      alumniEventContext(req),
      id,
      version,
      body.intent_id,
    );
  }

  @Get('events')
  @RequiresAlumniEventCapability('alumni.event.read')
  @ApiOperation({ summary: 'Keyset page of leaf-scoped events (limit <= 100)' })
  @ApiOkResponse({ type: AlumniEventModelPageResponseDto })
  list(
    @Query() query: AlumniEventListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelPageResponseDto> {
    return listAlumniEvents(this.model.deps, alumniEventContext(req), query);
  }

  @Get('events/:id')
  @RequiresAlumniEventCapability('alumni.event.read')
  @ApiOperation({ summary: 'One event with its current version' })
  @ApiOkResponse({ type: AlumniEventModelViewResponseDto })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelViewResponseDto> {
    return getAlumniEvent(this.model.deps, alumniEventContext(req), id);
  }
}
