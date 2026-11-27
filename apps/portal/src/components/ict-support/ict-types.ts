/**
 * Feature 20 — ICT support wire types and closed vocabularies (portal mirror).
 *
 * Mirrors the backend DTOs in backend/src/it-support/** (single source of
 * truth, FR-008 / rule 10) until the generated `@brightpath/shared` projection
 * replaces this file. The ticket status set is `open | in_progress | resolved
 * | closed`; the portal-only `on_hold` value is gone and the DTO rejects it.
 * Inputs carry no tenant, requester or actor; a leaf `organization_id` is only
 * a selection the server checks against the caller's grant, never authority.
 */

export const ICT_TICKET_STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;
export const ICT_TICKET_PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;
export const ICT_TICKET_CATEGORIES = [
  'hardware', 'software', 'network', 'email', 'security', 'account', 'other',
] as const;
export const ICT_DEVICE_STATUSES = ['active', 'in_repair', 'retired', 'lost'] as const;
export const ICT_SERVICE_STATUSES = ['planned', 'in_use', 'retired'] as const;
export const ICT_INTEGRATION_STATES = ['proposed', 'approved', 'rejected', 'applied'] as const;

export type IctTicketStatus = (typeof ICT_TICKET_STATUSES)[number];
export type IctTicketPriority = (typeof ICT_TICKET_PRIORITIES)[number];
export type IctTicketCategory = (typeof ICT_TICKET_CATEGORIES)[number];
export type IctDeviceStatus = (typeof ICT_DEVICE_STATUSES)[number];
export type IctServiceStatus = (typeof ICT_SERVICE_STATUSES)[number];
export type IctIntegrationState = (typeof ICT_INTEGRATION_STATES)[number];

/** DTO bounds (client mirror for UX only; the backend enforces). */
export const ICT_LIMITS = {
  titleMax: 120,
  descriptionMax: 4000,
  resolutionNoteMax: 2000,
  assetTagPattern: /^[A-Za-z0-9._-]{1,64}$/,
  deviceTypePattern: /^[A-Za-z0-9 ._-]{1,64}$/,
  locationMax: 120,
  custodyReasonMax: 200,
  opaqueRefPattern: /^[A-Za-z0-9._:-]{1,128}$/,
  uuidPattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  pageSize: 25,
} as const;

/** Working capability labels (CAPABILITY-NAMES: labels only, no authority). */
export const ICT_CAPABILITIES = {
  ticketAssign: 'ict.ticket.assign',
  ticketClose: 'ict.ticket.close',
  inventoryRead: 'ict.inventory.read',
  inventoryWrite: 'ict.inventory.write',
  serviceRead: 'ict.service.read',
  integrationPropose: 'ict.integration.propose',
  integrationReview: 'ict.integration.review',
} as const;

export interface IctTicket {
  id: string;
  organization_id: string;
  title: string;
  description: string | null;
  category: IctTicketCategory;
  priority: IctTicketPriority;
  status: IctTicketStatus;
  requested_by: string;
  assigned_to: string | null;
  resolution_note: string | null;
  resolution_evidence_class: string | null;
  /** Human wording of the evidence class, set by the server. */
  resolution_outcome: string | null;
  escalation_class: string;
  version: number;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IctDevice {
  id: string;
  organization_id: string;
  asset_tag: string;
  type: string;
  status: IctDeviceStatus;
  current_custodian_id: string | null;
  location: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface IctCustodyEvent {
  id: string;
  device_id: string;
  sequence_no: number;
  from_custodian_id: string | null;
  to_custodian_id: string | null;
  effective_at: string;
  reason: string;
  /** Null only for backfilled rows. */
  actor_id: string | null;
}

export interface IctServiceReference {
  kind: string;
  identifier: string;
  label: string | null;
}

export interface IctServiceRecord {
  id: string;
  organization_id: string;
  name: string;
  owner_id: string;
  status: IctServiceStatus;
  approved_reference: IctServiceReference | null;
  provider_account_ref: string | null;
  environment: string | null;
  /** Separate authorities this dependency relies on (requirement ids only). */
  separate_authority_dependencies: string[];
  grants_provider_activation: false;
  grants_secret_access: false;
  version: number;
}

export interface IctIntegrationChange {
  id: string;
  organization_id: string;
  service_id: string;
  provider_account_ref: string;
  environment: string;
  configuration_ref: string;
  state: IctIntegrationState;
  proposed_by: string;
  reviewed_by: string | null;
  reviewed_provider_account_ref: string | null;
  reviewed_environment: string | null;
  reviewer_evidence_ref: string | null;
  reviewed_at: string | null;
  version: number;
  created_at: string;
}

export interface IctStats {
  openTickets: number;
  resolvedToday: number;
  /** Null when the caller holds no inventory read grant. */
  activeDevices: number | null;
  criticalIssues: number;
}

export interface IctPage<T> {
  rows: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/** Informational ICT.CONTENT.REDACTED notice: classes removed, never values. */
export interface IctRedactionNotice {
  message: string;
  removed: string[];
}

export interface IctWriteResult<T> {
  record: T;
  redaction: IctRedactionNotice | null;
  replayed: boolean;
}

export interface IctTicketCreateInput {
  title: string;
  description?: string;
  category: IctTicketCategory;
  priority: IctTicketPriority;
}

export interface IctTicketStatusInput {
  status: IctTicketStatus;
  version: number;
  resolution_note?: string;
}

export interface IctTicketAssignInput {
  assignee_id: string;
  version: number;
}

export interface IctDeviceRegisterInput {
  organization_id: string;
  asset_tag: string;
  type: string;
  status: IctDeviceStatus;
  location?: string | null;
  custodian_id?: string | null;
}

export interface IctDeviceCustodyInput {
  expected_version: number;
  to_custodian_id: string | null;
  reason: string;
}

export interface IctIntegrationProposeInput {
  service_id: string;
  provider_account_ref: string;
  environment: string;
  configuration_ref: string;
}

export interface IctIntegrationReviewInput {
  version: number;
  decision: 'approve' | 'reject';
  reviewer_evidence_ref: string;
  /** The exact binding the reviewer saw; the server refuses it when stale. */
  provider_account_ref: string;
  environment: string;
}
