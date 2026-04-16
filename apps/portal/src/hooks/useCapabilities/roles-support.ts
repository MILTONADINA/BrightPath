import type { RoleCapabilities } from "./types";

export const SUPPORT_ROLES: Record<string, RoleCapabilities> = {
  security_officer: {
    routes: ['/dashboard', '/security/dashboard'],
    features: ['manage_visitors', 'approve_gate_passes', 'track_incidents', 'manage_patrols'],
    actions: ['check_in_visitor', 'check_out_visitor', 'approve_pass', 'report_incident', 'start_patrol'],
  },
  matron: {
    routes: ['/dashboard', '/matron/dashboard'],
    features: ['manage_dormitories', 'manage_welfare', 'view_boarding_students', 'manage_boarding_schedule'],
    actions: ['report_welfare_issue', 'resolve_welfare_issue', 'conduct_roll_call', 'manage_dormitory'],
  },
  warden: {
    routes: ['/dashboard', '/warden/dashboard'],
    features: ['manage_hostels', 'allocate_students', 'track_attendance', 'manage_hostel_reports'],
    actions: ['approve_allocation', 'reject_allocation', 'conduct_roll_call', 'generate_report'],
  },
  dvc: {
    routes: [
      '/dashboard',
      '/university/dvc/dashboard',
      '/university/vc/dashboard',
      '/university/dean/dashboard',
      '/reports',
      '/analytics',
    ],
    features: ['view_all_academic_data', 'manage_research', 'manage_thesis', 'view_quality_metrics'],
    actions: ['approve_thesis', 'review_research', 'generate_academic_reports', 'set_quality_standards'],
  },
  librarian: {
    routes: ['/dashboard', '/librarian/dashboard', '/library'],
    features: ['manage_library', 'manage_catalog', 'process_loans', 'view_library_reports'],
    actions: ['add_book', 'issue_book', 'return_book', 'send_overdue_reminder', 'generate_report'],
  },
  bursar: {
    routes: [
      '/dashboard',
      '/bursar/dashboard',
      '/finance/dashboard',
      '/finance/invoices',
      '/finance/payments-receipts',
    ],
    features: ['manage_fees', 'process_payments', 'view_financial_reports', 'manage_outstanding'],
    actions: ['record_payment', 'issue_invoice', 'send_reminder', 'generate_statement', 'reconcile'],
  },
  alumni_officer: {
    routes: ['/dashboard', '/alumni/dashboard'],
    features: ['manage_alumni', 'manage_events', 'track_donations', 'manage_outreach'],
    actions: ['add_alumni', 'create_event', 'record_donation', 'send_newsletter'],
  },
  sports_coach: {
    routes: ['/dashboard', '/sports/dashboard'],
    features: ['manage_teams', 'schedule_events', 'track_results', 'manage_training'],
    actions: ['create_team', 'schedule_match', 'record_result', 'manage_roster'],
  },
  lab_technician: {
    routes: ['/dashboard', '/lab/dashboard'],
    features: ['manage_equipment', 'schedule_maintenance', 'manage_inventory', 'track_safety'],
    actions: ['update_equipment_status', 'schedule_maintenance', 'complete_maintenance', 'update_inventory'],
  },
  transport_officer: {
    routes: ['/dashboard', '/transport/dashboard'],
    features: ['manage_fleet', 'manage_routes', 'schedule_trips', 'track_fuel'],
    actions: ['schedule_trip', 'update_trip_status', 'log_fuel', 'manage_vehicle'],
  },
  procurement_officer: {
    routes: ['/dashboard', '/procurement/dashboard'],
    features: ['manage_requisitions', 'manage_purchase_orders', 'manage_suppliers', 'view_analytics'],
    actions: ['create_requisition', 'approve_requisition', 'create_po', 'manage_vendor'],
  },
  maintenance_officer: {
    routes: ['/dashboard', '/maintenance/dashboard'],
    features: ['manage_work_orders', 'manage_facilities', 'schedule_maintenance', 'manage_supplies'],
    actions: ['create_work_order', 'update_status', 'complete_work_order', 'manage_facility'],
  },
  catering_manager: {
    routes: ['/dashboard', '/catering/dashboard'],
    features: ['manage_menu', 'manage_inventory', 'track_dietary', 'manage_orders'],
    actions: ['create_menu', 'update_inventory', 'process_order', 'manage_suppliers'],
  },
  it_support: {
    routes: ['/dashboard', '/it/dashboard'],
    features: ['manage_tickets', 'manage_devices', 'monitor_network', 'manage_security'],
    actions: ['create_ticket', 'resolve_ticket', 'manage_device', 'update_status'],
  },
  store_keeper: {
    routes: ['/dashboard', '/stores/dashboard'],
    features: ['manage_inventory', 'track_transactions', 'process_requisitions', 'generate_reports'],
    actions: ['stock_in', 'stock_out', 'approve_requisition', 'adjust_inventory'],
  },
};
