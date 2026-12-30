import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';

export function scoped(actor: SchoolGrantActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: { in: actor.scope.organizationIds },
  };
}

export function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

/** Key-order independent comparison of two flat draft payloads. */
export function canonical(value: unknown): string {
  const record = value as Record<string, unknown>;
  return JSON.stringify(
    Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => [key, record[key]]),
  );
}
