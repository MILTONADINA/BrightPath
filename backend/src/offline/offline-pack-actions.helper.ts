import type { RoleScopedRequest } from '../auth/roles.guard';
import { lmsOfflineActor } from '../lms/lms-offline-actor';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';
import {
  LmsOfflinePackDownloadDto,
  LmsOfflinePackListQueryDto,
  OfflineLmsPackGate,
} from './offline-lms-gate.helper';
import { OfflinePacksService } from './offline-packs.service';
import { assertOfflinePacksAdmitted } from './offline-boundaries.helper';

/** Body of OfflineController.list. */
export async function listOfflinePacks(
  packs: OfflinePacksService,
  gate: OfflineLmsPackGate,
  req: RoleScopedRequest,
  query: LmsOfflinePackListQueryDto,
) {
  const actor = lmsOfflineActor(req);
  assertOfflinePacksAdmitted('offline.packs.list'); // feature 27 FR-010
  const org = await gate.assertSchoolGrant(
    actor,
    query.organization_id,
    'lms.offline.pack.list',
  );
  return packs.list(actor.tenantId, org, query, actor.actorId);
}

/** Body of OfflineController.create. */
export async function createOfflinePack(
  packs: OfflinePacksService,
  gate: OfflineLmsPackGate,
  req: RoleScopedRequest,
  dto: CreateOfflinePackDto,
) {
  const actor = lmsOfflineActor(req);
  assertOfflinePacksAdmitted('offline.packs.create'); // feature 27 FR-010
  const org = await gate.assertSchoolGrant(
    actor,
    dto.school_id,
    'lms.offline.pack.create',
  );
  return packs.create(actor.tenantId, org, dto, actor.actorId);
}

/** Body of OfflineController.download. */
export async function downloadOfflinePack(
  packs: OfflinePacksService,
  gate: OfflineLmsPackGate,
  req: RoleScopedRequest,
  id: string,
  dto: LmsOfflinePackDownloadDto,
) {
  const actor = lmsOfflineActor(req);
  assertOfflinePacksAdmitted('offline.packs.download'); // feature 27 FR-010
  const stamp = await packs.assertDownloadAdmitted(
    actor.tenantId,
    actor.actorId,
    id,
  );
  return gate.download(actor, id, dto, stamp);
}
