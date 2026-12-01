import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import type { GrantStore } from './principal-grant.store';
import type { PrincipalActor } from './principal-capabilities.guard';
import type { PrincipalCapabilitiesGrantListQueryDto } from './dto/principal-capabilities.dto';

export async function listPrincipalGrantPage(
  store: Pick<GrantStore, 'listGrants'>,
  actor: PrincipalActor,
  query: PrincipalCapabilitiesGrantListQueryDto,
) {
  const take = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const binding: ListCursorBinding & { keyKind: 'id' } = {
    endpoint: 'GET /access/grants',
    keyKind: 'id',
    tenantId: actor.tenantId,
    schoolIds: [query.organization_id],
    filter: {
      principalId: query.principal_id,
      actorId: actor.principalId,
      order: 'id:asc',
    },
  };
  const cursor = decodeListCursorId(query.cursor, binding);
  const items = await store.listGrants({
    tenantId: actor.tenantId,
    organizationId: query.organization_id,
    principalId: query.principal_id,
    cursor,
    take,
  });
  return {
    items,
    pagination: 'LIVE_KEYSET' as const,
    next_cursor:
      items.length === take
        ? encodeListCursor(items[items.length - 1].id, binding)
        : null,
  };
}
