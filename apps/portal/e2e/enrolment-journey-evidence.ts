import assert from 'node:assert/strict';

/** Command replay is the existing membership read contract; there is no membership GET route. */
export interface MembershipExpectation {
  organization_id: string;
  learner_id: string;
  cohort_version_id: string;
  calendar_version_id: string;
  effective_from: string;
  prerequisite_record_id: string;
  intent_id: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function journeyRecord(json: unknown): Record<string, unknown> {
  let value = json;
  for (let depth = 0; depth < 3; depth += 1) {
    assert.ok(isRecord(value), 'object response required');
    if (!('data' in value)) return value;
    value = value.data;
  }
  throw new Error('Unexpected response envelope depth');
}

export function journeyUuid(value: unknown): string {
  assert.equal(typeof value, 'string', 'UUID string required');
  assert.ok(typeof value === 'string');
  assert.match(value, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  return value;
}

/** Every identity/scope/date field must belong to this request, not just an arbitrary returned id. */
export function requireMembership(json: unknown, expected: MembershipExpectation): Record<string, unknown> {
  const row = journeyRecord(json);
  journeyUuid(row.id);
  for (const [field, value] of Object.entries(expected)) assert.equal(row[field], value, `membership ${field}`);
  assert.equal(row.status, 'active');
  assert.ok(typeof row.created_at === 'string' && Number.isFinite(Date.parse(row.created_at)), 'creation timestamp required');
  return row;
}
