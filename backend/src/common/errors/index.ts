export { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
export { DomainException } from './domain.exception';
// Feature 40 FR-009 / FR-010 / FR-016: the typed user-key projection and the
// plain-language next-action copy every surface mirrors.
export {
  UX_NEXT_ACTIONS,
  UX_NEXT_ACTION_COPY_EN,
  UX_USER_KEY_SHAPE,
  errorProjectionTable,
  isRegisteredErrorCode,
  nextActionCopy,
  projectErrorCode,
  userKeyFor,
} from './error-user-keys';
export type { UxErrorProjection, UxNextAction } from './error-user-keys';
