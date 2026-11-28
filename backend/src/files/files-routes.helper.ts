import { Request } from 'express';
import { FilesService } from './files.service';
import { RequestUploadUrlDto, ConfirmUploadDto } from './dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { quarantinedConfirmation } from './files-download.helper';

/** Route bodies of FilesController; the service is passed in. */
export function requestUploadUrlFor(
  filesService: FilesService,
  dto: RequestUploadUrlDto,
  req: Request,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const userId = requireActorId(req.user?.sub);
  return filesService.requestUploadUrl(
    dto,
    tenantId,
    userId,
    req.userRoles ?? [],
  );
}

export async function confirmUploadFor(
  filesService: FilesService,
  dto: ConfirmUploadDto,
  req: Request,
) {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const userId = requireActorId(req.user?.sub);
  // FR-008 (features 54/73): QUARANTINED, never USABLE, no read capability.
  const confirmed = await filesService.confirmUpload(
    dto,
    tenantId,
    userId,
    dto.fileName ?? 'unknown',
    dto.mimeType ?? 'application/octet-stream',
    dto.sizeBytes ?? 0,
  );
  return quarantinedConfirmation(confirmed);
}
