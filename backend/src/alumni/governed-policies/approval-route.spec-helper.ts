import {
  grantWorld,
  TENANT,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { approverOperation } from '../../approver-grants/approver-families';

export const APPROVER = '30000000-0000-4000-8000-000000000003';

/**
 * A grant-only preparer and a second person the school named as approver for
 * `family`, over the shared grant world.
 */
export function approvalWorld(capability: string, family: string) {
  const built = grantWorld();
  const grants = built.db.access_grants as {
    findMany: (query?: {
      distinct?: string[];
      where?: Row & { operations?: { equals?: string[] } };
    }) => Promise<Row[]>;
  };
  const read = grants.findMany;
  // Two reads the shared world does not model, answered as the database does:
  // array equality on `operations`, and `distinct` on one column.
  grants.findMany = async (query) => {
    const exact = query?.where?.operations?.equals;
    let rows = await read(
      exact ? { ...query, where: { ...query.where, operations: {} } } : query,
    );
    if (exact)
      rows = rows.filter(
        (row) => JSON.stringify(row.operations) === JSON.stringify(exact),
      );
    const column = query?.distinct?.[0];
    return column
      ? [...new Map(rows.map((row) => [row[column], row])).values()]
      : rows;
  };
  built.db.$queryRaw = () =>
    Promise.resolve([{ epoch_ms: Date.now(), isolation: 'read committed' }]);
  built.rows('profiles').push({
    id: APPROVER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  built.named(capability);
  built.grant({
    principal_id: APPROVER,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  built.grant({
    principal_id: APPROVER,
    operations: [approverOperation(family)],
  });
  return built;
}
