import { StreamableFile } from '@nestjs/common';
import type { Request, Response } from 'express';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { FilesReadService } from './files-read.service';
import { FilesUseCaller } from './files-use-scope.helper';
import { DurableProcessReadFileQueryDto } from './dto/files-use-read.dto';
import { PROXY_RESIDUAL_STATEMENT } from './files-read.helper';
import { attachmentDisposition } from '../../common/security-content/context-encoders.helper';

export function filesUseCaller(req: Request): FilesUseCaller {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
  };
}

/** Body of FilesUsageController.read; the read service is passed in. */
export async function readFileOrChunk(
  readService: FilesReadService,
  id: string,
  query: DurableProcessReadFileQueryDto,
  req: Request,
  res: Response,
) {
  const caller = filesUseCaller(req);
  if (query.chunk === undefined) {
    return readService.envelope(id, query, caller);
  }
  const part = await readService.chunk(id, query, caller);
  res.setHeader('X-BrightPath-Object-Version', part.objectVersion);
  res.setHeader('X-BrightPath-Chunk', String(part.chunk));
  res.setHeader(
    'X-BrightPath-Chunk-Range',
    `${part.start}-${part.endInclusive}/${part.totalBytes}`,
  );
  res.setHeader('X-BrightPath-Next-Check', 'next-chunk-request');
  res.setHeader('X-BrightPath-Residual-Exposure', PROXY_RESIDUAL_STATEMENT);
  // The server-assigned id, never a stored or caller-supplied filename.
  return new StreamableFile(part.bytes, {
    type: 'application/octet-stream',
    disposition: attachmentDisposition(`${id}.part${part.chunk}`),
    length: part.bytes.length,
  });
}
