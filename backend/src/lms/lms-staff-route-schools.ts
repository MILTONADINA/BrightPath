import { isUUID } from 'class-validator';
import type { RouteSchool } from '../auth/role-grants/staff-grant-route';

/**
 * Where each staff LMS route acts. Guards run before validation, so every value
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

/** Every school lookup a staff route may declare; the census accepts no other. */
export const LMS_STAFF_ROUTE_SCHOOLS: readonly RouteSchool[] = [
  assignmentSchool,
  namedSchool,
  quizSchool,
  quizAnchorSchool,
];
