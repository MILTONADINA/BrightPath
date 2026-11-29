import { Request } from 'express';
import { PlatformService } from './platform.service';
import { ReviewTransferRequestDto } from './dto/review-transfer-request.dto';
import { requireActorId } from '../common/require-actor-id';

/** Handler bodies of PlatformAdminController, moved unchanged apart from the receiver. */
export function reviewTransferRequest(
  platformService: PlatformService,
  id: string,
  dto: ReviewTransferRequestDto,
  req: Request,
) {
  const reviewerId = requireActorId(req.user?.sub);
  return platformService.reviewTransferRequest(
    id,
    dto.tenant_id,
    dto.action,
    reviewerId,
    dto.reason,
  );
}
