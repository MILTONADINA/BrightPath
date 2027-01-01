/** University research governance screens; a live grant opens them. */
import { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from './route-helpers';

const ResearchPoliciesPage = lazyWithRetry(
  () => import('@/pages/university/governance/research/ResearchPoliciesPage'),
  'ResearchPoliciesPage'
);

const ResearchDecisionsPage = lazyWithRetry(
  () => import('@/pages/university/governance/research-decisions/ResearchDecisionsPage'),
  'ResearchDecisionsPage'
);

const ResearchSupervisorsPage = lazyWithRetry(
  () => import('@/pages/university/governance/research-supervisors/ResearchSupervisorsPage'),
  'ResearchSupervisorsPage'
);

export const researchGovernanceRoutes: RouteObject[] = [
  rbacRoute('/university/governance/research-supervisors', ResearchSupervisorsPage),
  rbacRoute('/university/governance/research', ResearchPoliciesPage),
  rbacRoute('/university/governance/research-decisions', ResearchDecisionsPage),
];
