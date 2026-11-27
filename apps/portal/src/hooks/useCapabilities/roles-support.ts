import type { RoleCapabilities } from './types';

export const SUPPORT_ROLES: Record<string, RoleCapabilities> = {
  matron: {
    routes: ['/dashboard', '/matron/dashboard'],
    features: [
      'manage_dormitories',
      'manage_welfare',
      'view_boarding_students',
      'manage_boarding_schedule',
    ],
    actions: [
      'report_welfare_issue',
      'resolve_welfare_issue',
      'conduct_roll_call',
      'manage_dormitory',
    ],
  },
  warden: {
    routes: ['/dashboard', '/warden/dashboard'],
    features: [
      'manage_hostels',
      'allocate_students',
      'track_attendance',
      'manage_hostel_reports',
    ],
    actions: [
      'approve_allocation',
      'reject_allocation',
      'conduct_roll_call',
      'generate_report',
    ],
  },
  librarian: {
    routes: ['/dashboard', '/librarian/dashboard', '/library'],
    features: [
      'manage_library',
      'manage_catalog',
      'process_loans',
      'view_library_reports',
    ],
    actions: [
      'add_book',
      'issue_book',
      'return_book',
      'send_overdue_reminder',
      'generate_report',
    ],
  },
  bursar: {
    routes: [
      '/dashboard',
      '/bursar/dashboard',
      '/finance/dashboard',
      '/finance/invoices',
      '/finance/payments-receipts',
      '/finance/analytics',
      '/finance/bank-transfers',
      '/finance/payment-operations',
      // FIRST_SCHOOL_PORTAL_V1 list A, finance_approver (first-school-role.catalogue.ts):
      // the screens holding the BP-FEE-POLICY-PUBLISH-001 control, the
      // BP-PAYMENT-REVERSAL-001 decision queue and the BP-FIN-CORRECTION-001
      // approval queue. Exact screens only; the backend authorizes.
      '/finance/collection/fee-drafts',
      '/finance/collection/reversals',
      '/finance/adjustments/corrections/approvals',
      // List A BP-FIN-VIEW-001 is also held by finance_approver: the settlement
      // report screen only, never the /finance/adjustments tree.
      '/finance/adjustments/reports',
    ],
    features: [
      'manage_fees',
      'process_payments',
      'view_financial_reports',
      'manage_outstanding',
    ],
    actions: [
      'record_payment',
      'issue_invoice',
      'send_reminder',
      'generate_statement',
      'reconcile',
    ],
  },
  lab_technician: {
    routes: ['/dashboard', '/lab/dashboard'],
    features: [
      'manage_equipment',
      'schedule_maintenance',
      'manage_inventory',
      'track_safety',
    ],
    actions: [
      'update_equipment_status',
      'schedule_maintenance',
      'complete_maintenance',
      'update_inventory',
    ],
  },
  transport_officer: {
    routes: ['/dashboard', '/transport/dashboard'],
    features: ['manage_fleet', 'manage_routes', 'schedule_trips', 'track_fuel'],
    actions: [
      'schedule_trip',
      'update_trip_status',
      'log_fuel',
      'manage_vehicle',
    ],
  },
  maintenance_officer: {
    routes: ['/dashboard', '/maintenance/dashboard'],
    features: [
      'manage_work_orders',
      'manage_facilities',
      'schedule_maintenance',
      'manage_supplies',
    ],
    actions: [
      'create_work_order',
      'update_status',
      'complete_work_order',
      'manage_facility',
    ],
  },
  store_keeper: {
    routes: ['/dashboard', '/stores/dashboard'],
    features: [
      'manage_inventory',
      'track_transactions',
      'process_requisitions',
      'generate_reports',
    ],
    actions: [
      'stock_in',
      'stock_out',
      'approve_requisition',
      'adjust_inventory',
    ],
  },
};
