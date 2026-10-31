import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type {
  PublishRouteDto,
  RouteVersionListQueryDto,
} from './dto/transport-trips.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import type { TransportService } from './transport.service';

/** Publish: a missing tenant fails closed (403) before any service call. */
export function publishRouteForRequest(
  service: TransportService,
  routeId: string,
  dto: PublishRouteDto,
  req: AuthenticatedRequest,
) {
  const tenant = requireTenantId(req.user?.tenant_id);
  return service.publishRoute(
    routeId,
    tenant,
    dto.intent_id,
    requireActorId(req.user?.sub),
  );
}

/** Version history: a missing tenant fails closed (403) before any service call. */
export function listVersionsForRequest(
  service: TransportService,
  routeId: string,
  query: RouteVersionListQueryDto,
  req: AuthenticatedRequest,
) {
  const tenant = requireTenantId(req.user?.tenant_id);
  return service.listRouteVersions(
    routeId,
    tenant,
    query,
    requireActorId(req.user?.sub),
  );
}
