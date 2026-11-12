import {
  Controller,
  Get,
  Headers,
  Inject,
  Logger,
  Param,
  ParseUUIDPipe,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { STORAGE_BUCKET } from './files-storage.service';
import {
  FILE_PROXY_PROFILE_SOURCE,
  FileProxyProfileSource,
  ProxySink,
  serveFileThroughProxy,
} from './files-proxy-stream.helper';

/** Wrap an Express response as a back-pressure-aware ProxySink. */
function expressSink(res: Response): ProxySink {
  return {
    status: (code) => void res.status(code),
    setHeader: (name, value) => void res.setHeader(name, value),
    write: (chunk) =>
      new Promise<void>((resolve, reject) => {
        const ok = res.write(chunk, (err) => (err ? reject(err) : undefined));
        if (ok) resolve();
        else res.once('drain', () => resolve());
      }),
    end: () => void res.end(),
    abort: () => void res.destroy(),
  };
}

/**
 * Feature 26 FR-010 / US-26.6: NestJS-controlled streaming proxy read.
 * Authority is revalidated before the first byte and at every
 * profile-bounded range/chunk boundary; disabled until a release profile
 * declares the per-boundary exposure.
 */
@ApiTags('Files')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden or authority changed before the first byte' })
@Controller('files')
@UseGuards(SupabaseGuard, RolesGuard)
export class FilesProxyController {
  private readonly logger = new Logger(FilesProxyController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
    @Inject(FILE_PROXY_PROFILE_SOURCE)
    private readonly profiles: FileProxyProfileSource,
  ) {}

  @Get(':id/content')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.BURSAR,
    UserRole.LIBRARIAN,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.HOD,
    UserRole.LECTURER,
  )
  @ApiOperation({
    summary: 'Stream file bytes through the revalidating proxy',
    description:
      'Only USABLE/ATTACHED files stream. Current authority is re-checked before the first byte and at every declared boundary; on revocation the stream stops before the next chunk. Delivered bytes are not recalled. Responses are private, no-store, nosniff and attachment disposition.',
  })
  @ApiParam({ name: 'id', description: 'File UUID', type: String })
  @ApiHeader({ name: 'Range', required: false, description: 'One byte range, e.g. bytes=0-1023' })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'Whole object', schema: { type: 'string', format: 'binary' } })
  @ApiResponse({
    status: 206,
    description: 'Requested byte range',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiNotFoundResponse({ description: 'File not found, out of scope or not servable' })
  @ApiResponse({ status: 416, description: 'Range not satisfiable' })
  @ApiServiceUnavailableResponse({ description: 'Proxy reads not enabled by the release profile' })
  async content(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('range') range: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const caller = {
      tenantId: requireTenantId(req.user?.tenant_id),
      userId: requireActorId(req.user?.sub),
    };
    await serveFileThroughProxy(
      {
        prisma: this.prisma,
        profiles: this.profiles,
        logger: this.logger,
        fetchObject: async (objectKey) => {
          const { data, error } = await this.supabase
            .getClient()
            .storage.from(STORAGE_BUCKET)
            .download(objectKey);
          if (error || !data) throw new Error('object unavailable');
          return Buffer.from(await data.arrayBuffer());
        },
      },
      caller,
      id,
      range,
      expressSink(res),
    );
  }
}
