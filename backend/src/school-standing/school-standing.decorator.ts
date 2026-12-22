import { SetMetadata } from '@nestjs/common';

export const ALLOW_WHILE_READ_ONLY_KEY = 'allowWhileReadOnly';
/** INV-AUTHZ-555: a non-safe route that stays usable for a read-only school
 * (export requests and retrievals; a verified-payment reopening). */
export const AllowWhileReadOnly = () =>
  SetMetadata(ALLOW_WHILE_READ_ONLY_KEY, true);

export const SCHOOL_DATA_EXPORT_KEY = 'schoolDataExport';
/** INV-AUTHZ-558: a handler whose only effect is taking the school's own data
 * out. Usable while read-only, without a plan entitlement. Never on a class. */
export const SchoolDataExport = (): MethodDecorator =>
  SetMetadata(SCHOOL_DATA_EXPORT_KEY, true);

const readOnlyExports = new WeakSet<object>();
export const admitReadOnlyExport = (request: object): void => {
  readOnlyExports.add(request);
};
export const isReadOnlyExport = (request: object): boolean =>
  readOnlyExports.has(request);

/** Server-only marker keyed by the request object; no client field can set it. */
const admitted = new WeakSet<object>();
export const admitByStanding = (request: object): void => {
  admitted.add(request);
};
export const isAdmittedByStanding = (request: object): boolean =>
  admitted.has(request);
