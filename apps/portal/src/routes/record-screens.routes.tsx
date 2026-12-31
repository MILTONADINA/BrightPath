/**
 * Record screens: learner records (feature 03), staff and school records
 * (feature 62) participation indicator definitions (feature 63) and
 * academic programmes (STRUCT-PROG). Sidebar
 * entries follow the capability projection; the backend authorizes every call.
 */
import { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from './route-helpers';

const LearnerRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/LearnerRecordsPage'), 'LearnerRecordsPage');
const StaffRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/StaffRecordsPage'), 'StaffRecordsPage');
const ParticipationDefinitionsPage = lazyWithRetry(
  () => import('@/pages/record-screens/ParticipationDefinitionsPage'),
  'ParticipationDefinitionsPage',
);
const AcademicProgrammesPage = lazyWithRetry(
  () => import('@/pages/record-screens/AcademicProgrammesPage'),
  'AcademicProgrammesPage',
);

export const recordScreenRoutes: RouteObject[] = [
  rbacRoute('/records/learners', LearnerRecordsPage),
  rbacRoute('/records/staff', StaffRecordsPage),
  rbacRoute('/records/participation-indicators', ParticipationDefinitionsPage),
  rbacRoute('/records/academic-programmes', AcademicProgrammesPage),
];
