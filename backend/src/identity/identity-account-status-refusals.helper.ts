import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The refusals of a status change. None names a role, school or tenant. */

/** Spec "API Requirements": 404 uniform for an id outside the caller's scope. */
export const accountNotFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Account not found.');

export const statusEdgeForbidden = () =>
  new DomainException(
    ErrorCode.IDENTITY_STATUS_EDGE_FORBIDDEN,
    'This status change is not allowed.',
  );

/** A role or grant the actor may not mutate, whichever vocabulary it is in. */
export const aboveOwnAuthority = () =>
  new DomainException(
    ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    'This account holds access above your own authority.',
  );

export const lastAdministrator = () =>
  new DomainException(
    ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR,
    'A school must keep at least one current administrator.',
  );
