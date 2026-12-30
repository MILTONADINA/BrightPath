/** Feature 41 FR-009 / FR-010: capability-projected portal navigation. */
export * from './capabilityProjection.types';
export * from './capabilityProjectionClient';
export {
  PROJECTION_MAX_AGE_MS,
  PROJECTION_REFRESH_AFTER_MS,
  PROJECTION_RETRY_AFTER_MS,
  isProjectionStale,
  purgeProjection,
} from './capabilityProjectionStore';
export * from './navOperationBindings';
export * from './filterNavigation';
export * from './grantRouting';
export * from './responseFromError';
export {
  CapabilityProjectionProvider,
  useCapabilityProjection,
  useIsOperationAdmitted,
  type CapabilityProjectionProviderProps,
} from './useCapabilityProjection';
export { useProjectedNavigation, type ProjectedNavigation, type ProjectedNavItem } from './useProjectedNavigation';
export {
  CapabilityNavigationNotice,
  type CapabilityNavigationNoticeProps,
} from './CapabilityNavigationNotice';
export { noticeText } from './CapabilityNavigationNotice.helpers';
