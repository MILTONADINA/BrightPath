/**
 * A grant-only school for route tests: people hold `access_grants` rows and no
 * `user_roles` row. Only SupabaseGuard is stood in (the identity provider
 * cannot be called). The matcher applies the predicates the guards send, so a
 * dropped tenant or school predicate lets a foreign row through.
 */
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedRequest } from '../../authenticated-request.interface';

type Row = Record<string, unknown>;

function holds(value: unknown, condition: unknown): boolean {
  if (condition === null) return value === null || value === undefined;
  if (condition instanceof Date || typeof condition !== 'object')
    return value === condition;
  return Object.entries(condition as Row).every(([operator, wanted]) => {
    if (operator === 'is') return matches(value as Row, wanted as Row);
    if (operator === 'in') return (wanted as unknown[]).includes(value);
    if (operator === 'has') return (value as unknown[]).includes(wanted);
    if (operator === 'isEmpty')
      return ((value as unknown[]).length === 0) === wanted;
    if (operator === 'lte') return (value as Date) <= (wanted as Date);
    if (operator === 'gt') return (value as string) > (wanted as string);
    return holds((value as Row)[operator], wanted);
  });
}

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    return holds(row[key], condition);
  });
}

function table(rows: Row[]) {
  const find = ({ where }: { where: Row }) =>
    rows.filter((row) => matches(row, where));
  return {
    findMany: (args: { where: Row }) => Promise.resolve(find(args)),
    findFirst: (args: { where: Row }) => Promise.resolve(find(args)[0] ?? null),
  };
}

export const TENANT = randomUUID();
export const SCHOOL = randomUUID();
export const SIBLING = randomUUID();
export const OTHER_TENANT = randomUUID();

export interface Person {
  id: string;
  tenantId: string;
}

export function grantOnlyWorld() {
  const organizations: Row[] = [SCHOOL, SIBLING].map((id) => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    parent_organization_id: null,
    schools: { tenant_id: TENANT, is_active: true },
  }));
  const profiles: Row[] = [];
  const grants: Row[] = [];
  const people = new Map<string, Person>();

  const grant = (who: Person, school: string, patch: Row) =>
    grants.push({
      id: randomUUID(),
      tenant_id: who.tenantId,
      organization_id: school,
      principal_id: who.id,
      scope_kind: 'SCHOOL',
      role: null,
      operations: [],
      purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: new Date('2020-01-01'),
      effective_to: null,
      ...patch,
    });

  /** A staff member of `school`, holding `capability` there when given. */
  const person = (
    label: string,
    options: {
      school?: string;
      tenantId?: string;
      capability?: string;
      role?: string;
    } = {},
  ) => {
    const { school = SCHOOL, tenantId = TENANT } = options;
    const who = { id: randomUUID(), tenantId };
    people.set(label, who);
    profiles.push({
      id: who.id,
      tenant_id: tenantId,
      status: 'active',
      archived_at: null,
    });
    grant(who, school, { role: options.role ?? 'teacher' });
    if (options.capability)
      grant(who, school, { operations: [options.capability] });
    return who;
  };

  const prisma = {
    organizations: table(organizations),
    profiles: table(profiles),
    access_grants: table(grants),
    access_grant_revocations: table([]),
  };

  const session: CanActivate = {
    canActivate(context: ExecutionContext): boolean {
      const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
      const header = request.headers?.['x-test-person'];
      const who = typeof header === 'string' ? people.get(header) : undefined;
      if (!who) return false;
      request.user = { sub: who.id, tenant_id: who.tenantId };
      return true;
    },
  };

  return { prisma, person, session };
}
