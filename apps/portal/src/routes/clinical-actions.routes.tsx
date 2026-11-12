/**
 * Feature 07 clinical action routes (US-07.5 to US-07.8).
 *
 * Relative child paths only. This array is NOT mounted here: the clinical
 * route group spreads it behind its deny-by-default release gate
 * (FR-009 / BP-RELEASE-AC-001), so no path is reachable while the release
 * profile admits no clinical operation. No navigation entry is added.
 */
import type { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';

const EmergencyActionPage = lazyWithRetry(
  () => import('@/pages/clinical/emergency/EmergencyActionPage'),
  'EmergencyActionPage',
);
const ScreeningObservationPage = lazyWithRetry(
  () => import('@/pages/clinical/screening/ScreeningObservationPage'),
  'ScreeningObservationPage',
);
const ReferralPage = lazyWithRetry(
  () => import('@/pages/clinical/referrals/ReferralPage'),
  'ReferralPage',
);
const ClinicalBillingPage = lazyWithRetry(
  () => import('@/pages/clinical/billing/ClinicalBillingPage'),
  'ClinicalBillingPage',
);

export const clinicalActionRoutes: RouteObject[] = [
  { path: 'clinical/emergency', element: <EmergencyActionPage /> },
  { path: 'clinical/screening', element: <ScreeningObservationPage /> },
  { path: 'clinical/referrals', element: <ReferralPage /> },
  { path: 'clinical/billing', element: <ClinicalBillingPage /> },
];
