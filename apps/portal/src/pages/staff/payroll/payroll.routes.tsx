/**
 * Payroll portal routes (feature 29) under /staff/payroll/*.
 *
 * The routes are always registered so `/staff/payroll` can never fall through
 * to the `/staff/:id` staff-detail route. Each page renders behind
 * <PayrollGate>, which is OFF unless VITE_FF_PAYROLL_PORTAL is "true"
 * (payroll is absent from FIRST_SCHOOL_PORTAL_V1), and makes no API call
 * while off. RBACRoute adds the existing presentation-only route check; the
 * backend still authorizes every payroll call by capability.
 */
import type { RouteObject } from 'react-router-dom';
import { createRBACRoute, RoleBasedLayout } from '@/routes/route-helpers';
import { lazyWithRetry } from '@/utils/lazyWithRetry';
import { createElement } from 'react';

const PayrollRuns = lazyWithRetry(
  () => import('./PayrollRunsPage').then((m) => ({ default: m.PayrollRunsPage })),
  'PayrollRuns',
);
const PayrollRunWorkspace = lazyWithRetry(
  () => import('./PayrollRunWorkspacePage').then((m) => ({ default: m.PayrollRunWorkspacePage })),
  'PayrollRunWorkspace',
);
const MyPayslips = lazyWithRetry(
  () => import('./MyPayslipsPage').then((m) => ({ default: m.MyPayslipsPage })),
  'MyPayslips',
);

export const PAYROLL_ROUTE_PATHS = {
  runs: '/staff/payroll',
  run: '/staff/payroll/runs/:runId',
  myPayslips: '/staff/payroll/my-payslips',
  myPayslip: '/staff/payroll/my-payslips/:payslipId',
} as const;

export const payrollRoutes: RouteObject[] = [
  {
    path: PAYROLL_ROUTE_PATHS.runs,
    element: createElement(RoleBasedLayout),
    children: [
      { index: true, element: createRBACRoute(PAYROLL_ROUTE_PATHS.runs, PayrollRuns) },
      { path: 'runs/:runId', element: createRBACRoute(PAYROLL_ROUTE_PATHS.run, PayrollRunWorkspace) },
      { path: 'my-payslips', element: createRBACRoute(PAYROLL_ROUTE_PATHS.myPayslips, MyPayslips) },
      { path: 'my-payslips/:payslipId', element: createRBACRoute(PAYROLL_ROUTE_PATHS.myPayslip, MyPayslips) },
    ],
  },
];
