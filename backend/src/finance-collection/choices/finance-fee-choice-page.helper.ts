import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { LIVE_KEYSET } from '../../common/dto/keyset-list-mode.dto';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { financeForbidden } from '../../finance/finance-refusal';
import type {
  FinanceFeeChoicePageDto,
  FinanceFeeChoicePageQueryDto,
} from './finance-fee-choice.dto';

type Row = { id: string; name: string };
type Seek = { where: { id?: { gt: string } }; take: number };

/** One keyset page of id and name, the cursor bound to list and school. */
export async function financeFeeChoicePage(
  list: string,
  tenantId: string,
  schoolIds: string[],
  query: FinanceFeeChoicePageQueryDto,
  filter: Record<string, string>,
  read: (seek: Seek) => Promise<Row[]>,
): Promise<FinanceFeeChoicePageDto> {
  const limit = Math.min(query.limit ?? 100, 100);
  const binding = {
    endpoint: `GET /finance/fee-choices/${list}`,
    keyKind: 'id' as const,
    filter,
    tenantId,
    schoolIds,
  };
  const after = decodeListCursorId(query.cursor, binding);
  const rows = await read({
    where: after === undefined ? {} : { id: { gt: after } },
    take: limit + 1,
  });
  const data = rows.slice(0, limit).map(({ id, name }) => ({ id, name }));
  const more = rows.length > limit;
  return {
    data,
    next_cursor: more
      ? encodeListCursor(data[data.length - 1].id, binding)
      : null,
    complete: !more,
    pagination: LIVE_KEYSET,
  };
}

/** A school the request names is never authority: it must be a held one. */
export function heldSchool(
  scope: ActorOrganizationScope,
  named: string,
): string {
  if (!scope.organizationIds.includes(named)) {
    throw financeForbidden(
      'The finance capability for this operation is required.',
    );
  }
  return named;
}
