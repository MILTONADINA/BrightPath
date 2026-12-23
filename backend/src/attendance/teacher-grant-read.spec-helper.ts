/**
 * In-memory world for the grant-only teacher reads (markable classes, one
 * assessment, the event feed). Every table EVALUATES the where-clause the code
 * sends, relation filters included, so removing a tenant, school, assignment or
 * grant predicate changes what a test sees. `admit` runs the route's own
 * declared guards (authentication excluded).
 */
import type { CanActivate, Type } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import {
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { TeacherGrantReadRequest } from './teacher-grant-read.guard';

export { SCHOOL_A, SCHOOL_A2, SCHOOL_B, TENANT_A, TENANT_B };

export const TEACHER = STAFF;
export const OTHER_TEACHER = STAFF_2;

export type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const OPERATORS = ['in', 'gt', 'gte', 'lt', 'lte', 'not'];

function compare(a: unknown, b: unknown): number {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'bigint' && typeof b === 'bigint') return Number(a - b);
  return String(a).localeCompare(String(b));
}

function matchesOperators(value: unknown, cond: Where): boolean {
  return Object.entries(cond).every(([op, bound]) => {
    if (op === 'in') return Array.isArray(bound) && bound.includes(value);
    if (op === 'not') return value !== bound;
    if (value === null) return false;
    const delta = compare(value, bound);
    if (op === 'gt') return delta > 0;
    if (op === 'gte') return delta >= 0;
    if (op === 'lt') return delta < 0;
    return delta <= 0;
  });
}

export function matchesDeep(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Where[]).some((w) => matchesDeep(row, w));
    if (key === 'AND')
      return (cond as Where[]).every((w) => matchesDeep(row, w));
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object') return value === cond;
    const clause = cond as Where;
    if (OPERATORS.some((op) => op in clause))
      return matchesOperators(value, clause);
    if ('some' in clause)
      return ((value as Row[] | null) ?? []).some((item) =>
        matchesDeep(item, clause.some as Where),
      );
    const inner = 'is' in clause ? (clause.is as Where) : clause;
    return value !== null && matchesDeep(value as Row, inner);
  });
}

interface Query {
  where?: Where;
  take?: number;
  skip?: number;
  orderBy?: Record<string, string> | Record<string, string>[];
}

export function memoryTable(rows: Row[]) {
  const select = (query: Query = {}): Row[] => {
    const order = [query.orderBy ?? []].flat();
    const hits = rows
      .filter((row) => matchesDeep(row, query.where))
      .sort((x, y) => {
        for (const clause of order) {
          const [field, direction] = Object.entries(clause)[0];
          const delta = compare(x[field], y[field]);
          if (delta !== 0) return direction === 'desc' ? -delta : delta;
        }
        return 0;
      });
    const start = query.skip ?? 0;
    return hits.slice(start, start + (query.take ?? 1000));
  };
  return {
    rows,
    findMany: jest.fn((query?: Query) => Promise.resolve(select(query))),
    findFirst: jest.fn((query?: Query) =>
      Promise.resolve(select(query)[0] ?? null),
    ),
    findUnique: jest.fn((query?: Query) =>
      Promise.resolve(select(query)[0] ?? null),
    ),
  };
}

export interface ClassSeed {
  id: string;
  school?: string;
  tenant?: string;
  homeroom?: string | null;
  currentYear?: boolean;
}

export async function teacherWorld() {
  const grants = grantStoreFake();
  const tables = {
    user_roles: memoryTable([]),
    staff: memoryTable([]),
    tenants: memoryTable([
      { id: TENANT_A, timezone: 'UTC' },
      { id: TENANT_B, timezone: 'UTC' },
    ]),
    classes: memoryTable([]),
    class_sections: memoryTable([]),
    class_subjects: memoryTable([]),
    timetable_entries: memoryTable([]),
    assessments: memoryTable([]),
    attendance_records: memoryTable([]),
    notifications: memoryTable([]),
    message_recipients: memoryTable([]),
    conversation_messages: memoryTable([]),
    conversation_participants: memoryTable([]),
    grades: memoryTable([]),
    students: memoryTable([]),
    realtime_events: memoryTable([]),
    realtime_event_retention: memoryTable([]),
  };
  const db = Object.assign(grants, tables);
  // The container hands the in-memory store out under the client's own type.
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: db }],
  }).compile();
  const prisma = module.get(PrismaService);
  return { db, prisma };
}

export type TeacherWorld = Awaited<ReturnType<typeof teacherWorld>>;

export function seedTeacherGrant(world: TeacherWorld, over: Row = {}): Row {
  return seedGrant(world.db, {
    principal_id: TEACHER,
    role: 'teacher',
    organization_id: SCHOOL_A,
    ...over,
  });
}

/** A legacy role label (user_roles row). */
export function seedLabel(
  world: TeacherWorld,
  role: string,
  school: string | null = SCHOOL_A,
  user: string = TEACHER,
): void {
  world.db.user_roles.rows.push({
    user_id: user,
    tenant_id: TENANT_A,
    role,
    organization_id: school,
  });
}

export function seedStaff(
  world: TeacherWorld,
  user: string = TEACHER,
  tenant: string = TENANT_A,
): string {
  const id = `staff-${tenant}-${user}`;
  world.db.staff.rows.push({
    id,
    tenant_id: tenant,
    user_id: user,
    profile_id: user,
    deleted_at: null,
  });
  return id;
}

export function seedClass(world: TeacherWorld, seed: ClassSeed): void {
  const tenant = seed.tenant ?? TENANT_A;
  world.db.classes.rows.push({
    id: seed.id,
    tenant_id: tenant,
    organization_id: seed.school ?? SCHOOL_A,
    class_teacher_id: seed.homeroom ?? null,
    name: seed.id,
    class_sections: [],
    capacity: 40,
    academic_years: {
      tenant_id: tenant,
      is_current: seed.currentYear ?? true,
    },
  });
}

function sectionOf(world: TeacherWorld, classId: string): Row {
  const owner = world.db.classes.rows.find((row) => row.id === classId)!;
  const id = `section-of-${classId}`;
  const existing = world.db.class_sections.rows.find((row) => row.id === id);
  if (existing) return existing;
  const section: Row = {
    id,
    class_id: classId,
    tenant_id: owner.tenant_id,
    name: 'A',
    class_teacher_id: null,
    grade_levels: null,
    programs: null,
    classes: {
      organization_id: owner.organization_id,
      class_teacher_id: owner.class_teacher_id,
    },
    _count: { student_enrollments: 0 },
    class_subjects: [],
  };
  (owner.class_sections as Row[]).push(section);
  world.db.class_sections.rows.push(section);
  return section;
}

/** A section homeroom: the staff row is the class teacher of one section. */
export function seedSectionHomeroom(
  world: TeacherWorld,
  classId: string,
  staffId: string,
): void {
  sectionOf(world, classId).class_teacher_id = staffId;
}

/** A live (or ended) class_subjects teaching assignment. */
export function seedAssignment(
  world: TeacherWorld,
  classId: string,
  subjectId: string,
  over: { teacher?: string; effectiveTo?: Date | null } = {},
): void {
  const section = sectionOf(world, classId);
  const assignment: Row = {
    id: `assignment-${classId}-${subjectId}-${over.teacher ?? TEACHER}`,
    tenant_id: section.tenant_id,
    teacher_id: over.teacher ?? TEACHER,
    class_section_id: section.id,
    subject_id: subjectId,
    effective_to: over.effectiveTo ?? null,
    class_sections: section,
    subjects: {
      id: subjectId,
      name: subjectId,
      code: subjectId,
      category: null,
    },
  };
  (section.class_subjects as Row[]).push(assignment);
  world.db.class_subjects.rows.push(assignment);
}

export function seedAssessment(
  world: TeacherWorld,
  id: string,
  classId: string,
  subjectId: string,
): void {
  const owner = world.db.classes.rows.find((row) => row.id === classId)!;
  world.db.assessments.rows.push({
    id,
    tenant_id: owner.tenant_id,
    organization_id: owner.organization_id,
    class_section_id: classId,
    subject_id: subjectId,
    name: id,
    deleted_at: null,
    classes: {
      tenant_id: owner.tenant_id,
      organization_id: owner.organization_id,
      name: owner.name,
      capacity: owner.capacity,
    },
  });
}

export interface RequestOver {
  user?: string;
  tenant?: string;
  impersonated?: boolean;
  params?: Record<string, string>;
}

/**
 * An authenticated request whose authorization snapshot carries exactly the
 * caller's live user_roles rows (none for a grant-only caller).
 */
export function teacherRequest(
  world: TeacherWorld,
  over: RequestOver = {},
): TeacherGrantReadRequest {
  const sub = over.user ?? TEACHER;
  const tenant = over.tenant ?? TENANT_A;
  const req = {
    user: {
      sub,
      tenant_id: tenant,
      ...(over.impersonated ? { actorSub: 'support' } : {}),
    },
    headers: {},
    query: {},
    params: over.params ?? {},
  };
  const snapshot: RequestAuthorizationSnapshot = {
    kind: 'request',
    subjectId: sub,
    tenantId: tenant,
    leafSchoolId: SCHOOL_A,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: new Date().toISOString(),
    sessionId: null,
    principalTenantId: tenant,
    profile: {
      found: true,
      status: 'active',
      tenantId: tenant,
      organizationId: SCHOOL_A,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: world.db.user_roles.rows
      .filter((row) => row.user_id === sub && row.tenant_id === tenant)
      .map((row) => ({
        role: row.role as string,
        organization_id: row.organization_id as string | null,
      })),
    mfa: {
      requireMfa: false,
      factor: null,
      sessionProven: true,
      hasVerifiedFactor: false,
    },
    sessionRevoked: false,
  };
  attachSnapshot(req, snapshot);
  return req;
}

type GuardType = new (
  reflector: Reflector,
  prisma: PrismaService,
) => CanActivate;

/** Run the guards the route itself declares (class, then handler). */
export async function admit(
  controller: Type<object>,
  method: string,
  req: object,
  prisma: PrismaService,
): Promise<void> {
  const prototype: unknown = controller.prototype;
  const handler: unknown =
    typeof prototype === 'object' && prototype
      ? Reflect.get(prototype, method)
      : undefined;
  if (typeof handler !== 'function') throw new Error(`no handler ${method}`);
  const reflector = new Reflector();
  const guards = [controller, handler].flatMap(
    (target) =>
      reflector.get<GuardType[] | undefined, string>(GUARDS_METADATA, target) ??
      [],
  );
  const context = new ExecutionContextHost([req], controller, handler);
  for (const guard of guards) {
    if (guard.name === SupabaseGuard.name) continue;
    await new guard(reflector, prisma).canActivate(context);
  }
}
