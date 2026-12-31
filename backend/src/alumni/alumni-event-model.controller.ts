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
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { AlumniEventOpsRefusals } from './alumni-event-route-merge.helper';
import { AlumniEventOpsNoQueryDto } from './dto/alumni-event-operations.dto';
import { AlumniEventModelService } from './alumni-event-model.service';
import { AlumniEventPublishGrantGuard } from './alumni-event-staff-grant.guard';
import {
  createAlumniEvent,
  getAlumniEvent,
  listAlumniEvents,
  updateAlumniEvent,
} from './alumni-event-version.helper';
import { publishVersionRoute } from './alumni-event-model-routes.helper';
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
import * as docs from './alumni-event-model.swagger';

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
  @ApiOperation(docs.CREATE_OPERATION)
  @ApiUnprocessableEntityResponse(docs.CREATE_UNPROCESSABLE)
  @ApiResponse(docs.CREATE_RESPONSE)
  create(@Body() body: AlumniEventCreateDto, @Req() req: RoleScopedRequest) {
    return createAlumniEvent(this.model.deps, alumniEventContext(req), body);
  }

  @Patch('events/:id')
  @RequiresAlumniEventCapability('alumni.event.update')
  @ApiOperation(docs.UPDATE_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelViewResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventUpdateDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelViewResponseDto> {
    return updateAlumniEvent(
      this.model.deps,
      alumniEventContext(req),
      id,
      body,
    );
  }

  @Post('events/:id/versions/:version/publish')
  @AdmitsSchoolGrant('alumni.event.publish')
  @HttpCode(HttpStatus.OK)
  @RequiresAlumniEventCapability('alumni.event.publish')
  @AlumniEventOpsRefusals({ long: { limit: 20, ttl: 60_000 } })
  @UseGuards(AlumniEventPublishGrantGuard)
  @ApiOperation(docs.PUBLISH_OPERATION)
  @ApiUnprocessableEntityResponse(docs.PUBLISH_UNPROCESSABLE)
  @ApiResponse(docs.PUBLISH_RESPONSE)
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseIntPipe) version: number,
    @Body() body: AlumniEventIntentDto,
    @Query() query: AlumniEventOpsNoQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return publishVersionRoute(this.model.deps, req, id, version, body, query);
  }

  @Get('events')
  @RequiresAlumniEventCapability('alumni.event.read')
  @ApiOperation(docs.LIST_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelPageResponseDto })
  list(
    @Query() query: AlumniEventListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelPageResponseDto> {
    return listAlumniEvents(this.model.deps, alumniEventContext(req), query);
  }

  @Get('events/:id')
  @RequiresAlumniEventCapability('alumni.event.read')
  @ApiOperation(docs.GET_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelViewResponseDto })
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelViewResponseDto> {
    return getAlumniEvent(this.model.deps, alumniEventContext(req), id);
  }
}
