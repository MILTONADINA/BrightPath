/**
 * Record screens: learner records (feature 03), staff and school records
 * (feature 62) and participation indicator definitions (feature 63). Sidebar
 * entries follow the capability projection; the backend authorizes every call.
 */
import { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from './route-helpers';

const RegistrationRulesPage = lazyWithRetry(() => import('@/pages/record-screens/RegistrationRulesPage'), 'RegistrationRulesPage');
const LmsGovernancePage = lazyWithRetry(() => import('@/pages/record-screens/LmsGovernancePage'), 'LmsGovernancePage');
const GovernedRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/GovernedRecordsPage'), 'GovernedRecordsPage');
const LearnerRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/LearnerRecordsPage'), 'LearnerRecordsPage');
const LearningAccessPage = lazyWithRetry(() => import('@/pages/record-screens/access/LearningAccessPage'), 'LearningAccessPage');
const StaffRecordsPage = lazyWithRetry(() => import('@/pages/record-screens/StaffRecordsPage'), 'StaffRecordsPage');
const AlumniCostApprovalsPage = lazyWithRetry(() => import('@/pages/record-screens/AlumniCostApprovalsPage'), 'AlumniCostApprovalsPage');
const ReportCardDeliveryPolicyPage = lazyWithRetry(() => import('@/pages/record-screens/ReportCardDeliveryPolicyPage'), 'ReportCardDeliveryPolicyPage');
const ParticipationDefinitionsPage = lazyWithRetry(
  () => import('@/pages/record-screens/ParticipationDefinitionsPage'),
  'ParticipationDefinitionsPage',
);

const LmsGovernedRecordsPage = lazyWithRetry(
  () => import('@/pages/lms/governed/GovernedRecordsPage'),
  'LmsGovernedRecordsPage',
);

export const recordScreenRoutes: RouteObject[] = [
  rbacRoute('/tertiary/registration-rules', RegistrationRulesPage),
  rbacRoute('/records/lms-governance', LmsGovernancePage),
  rbacRoute('/records/evidence-holds', GovernedRecordsPage),
  rbacRoute('/platform-admin/webhook-retention', GovernedRecordsPage),
  rbacRoute('/platform-admin/job-retention', GovernedRecordsPage),
  rbacRoute('/records/learners', LearnerRecordsPage),
  rbacRoute('/records/learning-access', LearningAccessPage),
  rbacRoute('/lms/governed-records', LmsGovernedRecordsPage),
  rbacRoute('/records/staff', StaffRecordsPage),
  rbacRoute('/records/alumni-cost-approvals', AlumniCostApprovalsPage),
  rbacRoute('/records/report-card-delivery', ReportCardDeliveryPolicyPage),
  rbacRoute('/records/participation-indicators', ParticipationDefinitionsPage),
];
