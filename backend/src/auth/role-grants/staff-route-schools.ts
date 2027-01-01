import { isUUID } from 'class-validator';
import {
  syncIntentBatchSchool,
  syncIntentSchool,
  syncIntentStatusSchool,
} from '../../sync/sync-intent-schools.helper';
import type { RouteSchool } from './staff-grant-route';

/**
 * Where each staff route that admits on a grant acts. Guards run before validation, so every value
 * taken from the request is type-checked here.
 */
const uuidOrNull = (value: unknown): string | null =>
  typeof value === 'string' && isUUID(value) ? value : null;

/** The school of the assignment in the path. */
export const assignmentSchool: RouteSchool = async ({
  request,
  prisma,
  tenantId,
}) => {
  const id = uuidOrNull(request.params?.id);
  if (!id) return null;
  const row = await prisma.lms_assignments.findFirst({
    where: { id, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
};

/** The school the body or query names; membership of it is then proved. */
export const namedSchool: RouteSchool = ({ request }) => {
  const body = request.body as { organization_id?: unknown } | undefined;
  return Promise.resolve(
    uuidOrNull(body?.organization_id ?? request.query?.organization_id),
  );
};

/** The school of the quiz in the path. */
export const quizSchool: RouteSchool = async ({
  request,
  prisma,
  tenantId,
}) => {
  const id = uuidOrNull(request.params?.id);
  if (!id) return null;
  const row = await prisma.lms_quizzes.findFirst({
    where: { id, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
};

/** The school of the class a new quiz draft is anchored on. */
export const quizAnchorSchool: RouteSchool = async ({
  request,
  prisma,
  tenantId,
}) => {
  const body = request.body as { class_id?: unknown } | undefined;
  const id = uuidOrNull(body?.class_id);
  if (!id) return null;
  const row = await prisma.classes.findFirst({
    where: { id, tenant_id: tenantId },
    select: { organization_id: true },
  });
  return row?.organization_id ?? null;
};

/** A route that names its school in a path parameter. */
export type PathSchool = RouteSchool & { pathParam: string };

/** The school is the path parameter `param`; membership of it is then proved. */
export function pathSchool(param: string): PathSchool {
  const lookup: RouteSchool = ({ request }) =>
    Promise.resolve(uuidOrNull(request.params?.[param]));
  return Object.assign(lookup, { pathParam: param });
}

/**
 * The record lookups a staff route may declare. Beside them the census accepts
 * only `pathSchool` of a parameter the route's path carries.
 */
export const STAFF_ROUTE_SCHOOLS: readonly RouteSchool[] = [
  assignmentSchool,
  namedSchool,
  quizSchool,
  quizAnchorSchool,
  syncIntentSchool,
  syncIntentBatchSchool,
  syncIntentStatusSchool,
];
