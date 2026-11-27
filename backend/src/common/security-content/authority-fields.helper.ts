/**
 * Feature 79 FR-002 - shared authority-field rejection rule.
 *
 * Authority fields (tenant, school, principal, role, status, price, balance,
 * ownership) are server-derived and MUST NEVER be accepted from a request
 * body. Prototype-pollution keys are rejected everywhere. The rule walks the
 * raw body (before class-transformer) at any depth. A handler that has a
 * reviewed, documented reason to accept one of these names (for example a
 * domain `status` enum that is not lifecycle authority) lists it in
 * `reviewedExemptions`; the exemption is per endpoint, never global.
 *
 * Pure. Error messages name the field class only, never echo the value
 * (INV-SEC-005).
 */

export const AUTHORITY_FIELD_CLASSES = Object.freeze({
  tenant: ['tenant_id', 'tenantId', 'tenant'],
  school: ['school_id', 'schoolId', 'organization_id', 'organizationId'],
  principal: [
    'principal_id',
    'principalId',
    'actor_id',
    'actorId',
    'user_id',
    'userId',
  ],
  role: [
    'role',
    'roles',
    'role_id',
    'roleId',
    'is_admin',
    'isAdmin',
    'permissions',
    'capabilities',
  ],
  status: [
    'status',
    'lifecycle_state',
    'lifecycleState',
    'approval_status',
    'approvalStatus',
  ],
  price: ['price', 'unit_price', 'unitPrice', 'amount_due', 'amountDue'],
  balance: [
    'balance',
    'outstanding_balance',
    'outstandingBalance',
    'credit_balance',
  ],
  ownership: [
    'owner_id',
    'ownerId',
    'created_by',
    'createdBy',
    'uploaded_by',
    'uploadedBy',
  ],
} as const);

export type AuthorityFieldClass = keyof typeof AUTHORITY_FIELD_CLASSES;

export const PROTOTYPE_POLLUTION_KEYS = Object.freeze([
  '__proto__',
  'constructor',
  'prototype',
]);

const FIELD_TO_CLASS: ReadonlyMap<string, AuthorityFieldClass> = new Map(
  (
    Object.entries(AUTHORITY_FIELD_CLASSES) as [
      AuthorityFieldClass,
      readonly string[],
    ][]
  ).flatMap(([cls, names]) => names.map((n) => [n, cls] as const)),
);

export interface AuthorityFieldFinding {
  /** Dotted path with array indices collapsed to `[]`. */
  path: string;
  fieldClass: AuthorityFieldClass | 'prototype_pollution';
}

const MAX_WALK_DEPTH = 32;

/** Find every authority or prototype-pollution key in a raw request body. */
export function findAuthorityFields(
  body: unknown,
  reviewedExemptions: readonly string[] = [],
): AuthorityFieldFinding[] {
  const findings: AuthorityFieldFinding[] = [];
  const exempt = new Set(reviewedExemptions);
  const walk = (value: unknown, path: string, depth: number): void => {
    if (value === null || typeof value !== 'object') return;
    if (depth > MAX_WALK_DEPTH) {
      findings.push({ path, fieldClass: 'prototype_pollution' });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, `${path}[]`, depth + 1));
      return;
    }
    for (const key of Object.keys(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (PROTOTYPE_POLLUTION_KEYS.includes(key)) {
        findings.push({ path: childPath, fieldClass: 'prototype_pollution' });
        continue;
      }
      const cls = FIELD_TO_CLASS.get(key);
      if (cls && !exempt.has(childPath))
        findings.push({ path: childPath, fieldClass: cls });
      walk((value as Record<string, unknown>)[key], childPath, depth + 1);
    }
  };
  walk(body, '', 0);
  return findings;
}

/** Class-only description safe to return in a 400 (no values, no paths of PII). */
export function describeAuthorityFindings(
  findings: readonly AuthorityFieldFinding[],
): string[] {
  return [...new Set(findings.map((f) => `${f.path}:${f.fieldClass}`))];
}
