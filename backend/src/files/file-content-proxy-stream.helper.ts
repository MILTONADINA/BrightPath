import { Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type FileProxyProfileSource,
  type ProxyOutcome,
  type ProxySink,
  serveFileThroughProxy,
} from './files-proxy-stream.helper';

/**
 * Feature 26 FR-010 / FR-011 (BP-FILE-REVOCATION-BOUNDARY-001): the content
 * route delivers its verified promoted bytes ONLY through the shared gated
 * stream (serveFileThroughProxy -> FileProxyRevalidationGate). Authority is
 * re-read before the first byte, before a range and at every profile-bounded
 * chunk boundary; on revocation the response is aborted before the next
 * chunk. Bytes already written are never claimed recalled.
 */
const logger = new Logger('FileContentProxyStream');

/** Express response as a ProxySink: writes honour flush, abort truncates. */
export function expressProxySink(res: Response): ProxySink {
  return {
    status: (code) => {
      res.status(code);
    },
    setHeader: (name, value) => {
      res.setHeader(name, value);
    },
    write: (chunk) =>
      new Promise<void>((resolve, reject) => {
        res.write(chunk, (err?: Error | null) =>
          err ? reject(err) : resolve(),
        );
      }),
    end: () => {
      res.end();
    },
    abort: () => {
      res.destroy();
    },
  };
}

/** Stream already-verified promoted bytes through the revalidation gate. */
export function streamPromotedContentThroughGate(
  prisma: PrismaService,
  profiles: FileProxyProfileSource,
  req: Request,
  fileId: string,
  verifiedBytes: Buffer,
  res: Response,
): Promise<ProxyOutcome> {
  const caller = {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
  };
  return serveFileThroughProxy(
    {
      prisma,
      profiles,
      fetchObject: () => Promise.resolve(verifiedBytes),
      logger,
    },
    caller,
    fileId,
    req.headers?.range,
    expressProxySink(res),
  );
}
