/** Academic programme drafting and publishing; a stored grant opens each. */
import { RouteObject } from 'react-router-dom';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { rbacRoute } from './route-helpers';

const ProgrammeDraftingPage = lazyWithRetry(
  () => import('@/pages/university/programmes/ProgrammeDraftingPage'),
  'ProgrammeDraftingPage'
);

const ProgrammePublishingPage = lazyWithRetry(
  () => import('@/pages/university/programmes/ProgrammePublishingPage'),
  'ProgrammePublishingPage'
);

export const academicProgrammeRoutes: RouteObject[] = [
  rbacRoute('/university/programme-drafting', ProgrammeDraftingPage),
  rbacRoute('/university/programme-publishing', ProgrammePublishingPage),
];
