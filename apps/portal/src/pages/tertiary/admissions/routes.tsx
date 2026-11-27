/**
 * Feature 84 admissions lane: staff routes under /tertiary/admissions.
 * Spread into support.routes.tsx. A caller without the route in their
 * capability routes is redirected by RBACRoute (denied = route absent); the
 * backend re-checks its own capability on every call regardless.
 */
import type { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from '@/routes/route-helpers';

const AdmissionsQueuePage = lazyWithRetry(
  () => import('./AdmissionsQueuePage'),
  'AdmissionsQueuePage',
);
const ReviewerPacketPage = lazyWithRetry(
  () => import('./ReviewerPacketPage'),
  'ReviewerPacketPage',
);

export const tertiaryAdmissionsRoutes: RouteObject[] = [
  rbacRoute('/tertiary/admissions', AdmissionsQueuePage),
  rbacRoute('/tertiary/admissions/:caseId', ReviewerPacketPage),
];
