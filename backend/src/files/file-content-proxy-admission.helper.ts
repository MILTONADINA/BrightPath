import type { Request } from 'express';
import { validateBoundaryDeclaration } from '../common/custody/file-exposure-boundary.policy';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type FileProxyProfileSource,
  resolveCurrentFileReadAuthority,
} from './files-proxy-stream.helper';

/**
 * OP-DEDUP-FILES: GET /files/:id/content was bound by the feature 54
 * lifecycle read (served, owner) and the feature 26 proxy read. Before the
 * survivor reads any byte it now also enforces the removed proxy handler's
 * refusals:
 * - no release-profile boundary declaration -> 503 STORAGE.PROXY.PROFILE_UNAVAILABLE;
 * - only USABLE/ATTACHED custody, and a non-staff caller only their own
 *   upload or a file of a student they currently relate to -> 404 FILE.NOT_FOUND.
 */
export async function assertProxyReadAdmitted(
  prisma: PrismaService,
  profiles: FileProxyProfileSource,
  req: Request,
  fileId: string,
): Promise<void> {
  const profile = await profiles.current();
  if (!profile || !validateBoundaryDeclaration(profile.declaration).ok) {
    throw new DomainException(
      ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE,
      'File proxy reads are not enabled by the active release profile',
    );
  }
  const caller = {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
  };
  if (
    !(await resolveCurrentFileReadAuthority(prisma, caller, fileId, profiles))
  ) {
    throw new DomainException(ErrorCode.FILE_NOT_FOUND, 'File not found');
  }
}
