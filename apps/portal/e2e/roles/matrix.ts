import type { TestRole } from '../seed/accounts';
import { data } from './support';

/**
 * Backend endpoint matrix. `roles` is derived from the `@Roles(...)` decorator
 * on each controller handler (backend/src), NOT from observed responses; a role
 * outside `roles` must get 403 from the backend. Bodies are empty so a refused
 * call that wrongly succeeded would fail validation instead of writing data.
 */
export type Endpoint = {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: () => string;
  body?: unknown;
  roles: TestRole[];
  /** Status an authorised caller gets (200 reads, 400 empty-body writes, 404 for the random id). */
  okStatus: number;
};

const A = data.tenants.A;
const NO_SUCH_ID = '00000000-0000-4000-8000-000000000001';

export const ENDPOINTS: Endpoint[] = [
  { id: 'staff-list', method: 'GET', path: () => '/staff', roles: ['admin', 'principal'], okStatus: 200 },
  { id: 'staff-create', method: 'POST', path: () => '/staff', body: {}, roles: ['admin'], okStatus: 400 },
  { id: 'student-read', method: 'GET', path: () => `/students/${A.schools.s1.studentId}`, roles: ['admin', 'teacher', 'parent'], okStatus: 200 },
  { id: 'student-list', method: 'GET', path: () => '/students', roles: ['admin', 'principal', 'finance', 'teacher'], okStatus: 200 },
  { id: 'student-create', method: 'POST', path: () => '/students', body: {}, roles: ['admin', 'teacher'], okStatus: 400 },
  { id: 'student-delete', method: 'DELETE', path: () => `/students/${NO_SUCH_ID}`, roles: ['admin'], okStatus: 404 },
  { id: 'class-list', method: 'GET', path: () => '/classes', roles: ['admin', 'principal', 'teacher'], okStatus: 200 },
  { id: 'class-create', method: 'POST', path: () => '/classes', body: {}, roles: ['admin', 'principal'], okStatus: 400 },
  { id: 'invoice-list', method: 'GET', path: () => '/finance/invoices', roles: ['admin', 'finance'], okStatus: 200 },
  { id: 'invoice-create', method: 'POST', path: () => '/finance/invoices', body: {}, roles: ['admin', 'finance'], okStatus: 400 },
  { id: 'overdue-fees', method: 'GET', path: () => '/finance/overdue-fees', roles: ['admin', 'finance', 'principal'], okStatus: 200 },
  // Tenant-wide policy: needs a tenant-wide grant, so the school-scoped admin/principal are refused.
  { id: 'session-settings', method: 'PATCH', path: () => '/auth/session-settings', body: {}, roles: ['owner'], okStatus: 200 },
  { id: 'guardian-link', method: 'POST', path: () => '/guardians/link', body: {}, roles: ['admin', 'principal'], okStatus: 400 },
];

export type Foreign = { id: string; label: string; marker: string };
export type IsolationTarget = { id: string; method: 'GET'; path: (fid: string) => string; pick: (f: Foreign[]) => Foreign[] };

/** Ids of resources the tenant-A / school-1 principals must never reach. */
export function foreignResources(kind: 'student' | 'class' | 'school'): Foreign[] {
  const B = data.tenants.B;
  const pick = (label: string, s: (typeof A)['schools']['s1']): Foreign => ({
    id: kind === 'student' ? s.studentId : kind === 'class' ? s.classId : s.orgId,
    label,
    marker: kind === 'student' ? s.admissionNumber : kind === 'class' ? s.classId : s.orgId,
  });
  return [pick('tenant A school 2', A.schools.s2), pick('tenant B school 1', B.schools.s1), pick('tenant B school 2', B.schools.s2)];
}

export const ISOLATION_TARGETS: { kind: 'student' | 'class' | 'school'; path: (id: string) => string }[] = [
  { kind: 'student', path: (id) => `/students/${id}` },
  { kind: 'class', path: (id) => `/classes/${id}` },
  { kind: 'school', path: (id) => `/organization/schools/${id}/basic` },
];

/** List endpoints must not carry foreign rows. */
export const LIST_LEAK_ENDPOINTS = ['/students', '/classes', '/staff'] as const;

export function leakMarkers(): string[] {
  const B = data.tenants.B;
  return [
    A.schools.s2.admissionNumber, A.schools.s2.classId, A.schools.s2.studentId,
    B.schools.s1.admissionNumber, B.schools.s2.admissionNumber, B.schools.s1.classId, B.schools.s2.classId,
    B.schools.s1.studentId, B.schools.s2.studentId, B.id, B.schools.s1.orgId, B.schools.s2.orgId,
  ];
}
