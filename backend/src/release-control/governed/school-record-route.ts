/**
 * Feature 30 FR-073 for the school governed-record routes: a live staff role
 * grant at the named school passes the role gate; the service then requires the
 * drafting capability or the nomination. A read names the school in the query,
 * a write in the body, whatever the request method is.
 */
import { NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { RouteSchool } from '../../auth/role-grants/staff-grant-route';

const uuidOrNull = (value: unknown): string | null =>
  typeof value === 'string' && isUUID(value) ? value : null;

export const queriedSchool: RouteSchool = ({ request }) =>
  Promise.resolve(uuidOrNull(request.query?.organizationId));

export const bodiedSchool: RouteSchool = ({ request }) => {
  const body = request.body as { organizationId?: unknown } | undefined;
  return Promise.resolve(uuidOrNull(body?.organizationId));
};

/** The answer `schoolActor` gives for a school the caller does not reach. */
export const schoolRecordsRefused = () =>
  new NotFoundException('School not found.');
