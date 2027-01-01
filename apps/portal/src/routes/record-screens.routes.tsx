/**
 * Record screens: learner records (feature 03), staff and school records
 * (feature 62) and participation indicator definitions (feature 63). Sidebar
 * entries follow the capability projection; the backend authorizes every call.
 */
import { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from './route-helpers';

const LmsGovernancePage = lazyWithRetry(() => import('@/pages/record-screens/LmsGovernancePage'), 'LmsGovernancePage');
const LearnerRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/LearnerRecordsPage'), 'LearnerRecordsPage');
const StaffRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/StaffRecordsPage'), 'StaffRecordsPage');
const ParticipationDefinitionsPage = lazyWithRetry(
  () => import('@/pages/record-screens/ParticipationDefinitionsPage'),
  'ParticipationDefinitionsPage',
);

const BoardingWelfareAssignmentsPage = lazyWithRetry(
  () => import('@/pages/record-screens/BoardingWelfareAssignmentsPage'),
  'BoardingWelfareAssignmentsPage',
);
const BoardingPlacementAssignmentsPage = lazyWithRetry(
  () => import('@/pages/record-screens/BoardingPlacementAssignmentsPage'),
  'BoardingPlacementAssignmentsPage',
);
const StaffDutyAssignmentsPage = lazyWithRetry(
  () => import('@/pages/record-screens/StaffDutyAssignmentsPage'),
  'StaffDutyAssignmentsPage',
);

export const recordScreenRoutes: RouteObject[] = [
  rbacRoute('/records/lms-governance', LmsGovernancePage),
  rbacRoute('/records/learners', LearnerRecordsPage),
  rbacRoute('/records/staff', StaffRecordsPage),
  rbacRoute('/records/participation-indicators', ParticipationDefinitionsPage),
  rbacRoute('/records/boarding-welfare', BoardingWelfareAssignmentsPage),
  rbacRoute('/records/boarding-placement', BoardingPlacementAssignmentsPage),
  rbacRoute('/records/staff-assignments', StaffDutyAssignmentsPage),
];
