/**
 * Feature 84 progression lane routes. Spread by routes/support.routes.tsx.
 * Route presence is presentation only; the backend authorizes every read.
 */
import type { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from '@/routes/route-helpers';

const ProgressionPage = lazyWithRetry(
  () => import('@/pages/tertiary/progression/ProgressionPage'),
  'TertiaryProgressionPage',
);

export const tertiaryProgressionRoutes: RouteObject[] = [
  rbacRoute('/tertiary/progression', ProgressionPage),
];
