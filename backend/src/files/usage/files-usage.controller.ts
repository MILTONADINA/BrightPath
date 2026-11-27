import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { FilesUseOperationGate, FilesUseProfileGuard } from './files-use-profile.guard';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import { FilesAttachService } from './files-attach.service';
import { FilesReadService } from './files-read.service';
import { FilesUseCaller } from './files-use-scope.helper';
import { DurableProcessAttachFileDto, DurableProcessAttachmentResponseDto } from './dto/files-use-attach.dto';
import { DurableProcessReadEnvelopeDto, DurableProcessReadFileQueryDto } from './dto/files-use-read.dto';
import { PROXY_RESIDUAL_STATEMENT } from './files-read.helper';
import { attachmentDisposition } from '../../common/security-content/context-encoders.helper';

export function filesUseCaller(req: Request): FilesUseCaller {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
  };
}

/**
 * Feature 15 files-use routes (FR-006 attach, FR-010 read). Authority is the
 * `file.attach` / `file.read` capability on the business record, never a role
 * title: RolesGuard runs (auth, tenant context) with @SkipRoles, and the
 * capability check happens in the service under current state. The profile
 * gate runs FIRST so a disabled operation answers before any domain read.
 */
@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiNotFoundResponse({ description: 'Not found, not visible, or operation disabled (RELEASE.OPERATION.DISABLED)' })
@Controller('files')
@UseGuards(FilesUseProfileGuard, SupabaseGuard, RolesGuard)
export class FilesUsageController {
  constructor(
    private readonly attachService: FilesAttachService,
    private readonly readService: FilesReadService,
  ) {}

  @Post(':id/attachments')
  @HttpCode(HttpStatus.CREATED)
  @SkipRoles()
  @FilesUseOperationGate('attach')
  @DurableMutation('file.attach')
  @ApiOperation({ summary: 'Attach a usable file to an authorized business record (FR-006)' })
  @ApiParam({ name: 'id', description: 'File object UUID', type: String })
  @ApiCreatedResponse({ type: DurableProcessAttachmentResponseDto })
  @ApiConflictResponse({ description: 'Not usable, duplicate link, linked elsewhere or intent conflict' })
  @ApiUnprocessableEntityResponse({ description: 'Purpose mismatch or unsupported record type' })
  attach(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: DurableProcessAttachFileDto,
    @Req() req: Request,
  ): Promise<DurableProcessAttachmentResponseDto> {
    return this.attachService.attach(id, dto, filesUseCaller(req));
  }

  @Get(':id/read')
  @SkipRoles()
  @FilesUseOperationGate('read')
  @Throttle({ long: { limit: 120, ttl: 60_000 } })
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({
    summary: 'Read a private file under current authority (FR-010)',
    description:
      'Without `chunk`: the read envelope {mode: CAPABILITY|PROXY, ...} with the ' +
      'declared next-check boundary and residual exposure. With `chunk` (PROXY ' +
      'mode): that chunk of bytes, re-authorized for this request.',
  })
  @ApiParam({ name: 'id', description: 'File object UUID', type: String })
  @ApiProduces('application/json', 'application/octet-stream')
  @ApiOkResponse({ type: DurableProcessReadEnvelopeDto, description: 'Read envelope, or one proxied chunk' })
  @ApiConflictResponse({ description: 'Object changed since the envelope (FILE.READ.VERSION_MISMATCH)' })
  @ApiUnprocessableEntityResponse({ description: 'Chunk out of range or wrong mode' })
  async read(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query() query: DurableProcessReadFileQueryDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DurableProcessReadEnvelopeDto | StreamableFile> {
    const caller = filesUseCaller(req);
    if (query.chunk === undefined) {
      return this.readService.envelope(id, query, caller);
    }
    const part = await this.readService.chunk(id, query, caller);
    res.setHeader('X-BrightPath-Object-Version', part.objectVersion);
    res.setHeader('X-BrightPath-Chunk', String(part.chunk));
    res.setHeader('X-BrightPath-Chunk-Range', `${part.start}-${part.endInclusive}/${part.totalBytes}`);
    res.setHeader('X-BrightPath-Next-Check', 'next-chunk-request');
    res.setHeader('X-BrightPath-Residual-Exposure', PROXY_RESIDUAL_STATEMENT);
    // The server-assigned id, never a stored or caller-supplied filename.
    return new StreamableFile(part.bytes, {
      type: 'application/octet-stream',
      disposition: attachmentDisposition(`${id}.part${part.chunk}`),
      length: part.bytes.length,
    });
  }
}
