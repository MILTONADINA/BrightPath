/**
 * University API - ethics approvals and research data grants (feature 77
 * FR-035 to FR-038). Calls only the NestJS backend. Each read names the school
 * the session acts in; each write carries one intent id in the body and as the
 * Idempotency-Key header.
 */
import { backendApi } from '../backendApi';

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

export interface ProjectRow {
  id: string;
  title: string;
  stage: string | null;
  supervisor_name: string | null;
}

export interface EthicsApprovalRow {
  id: string;
  scope: string[];
  valid_from: string;
  valid_to: string | null;
  state: string;
}

export interface DataGrantRow {
  id: string;
  holder_name: string | null;
  purpose: string;
  active: boolean;
  valid_to: string | null;
}

export interface RecipientRow {
  user_id: string;
  name: string | null;
}

export type EthicsView = 'waiting' | 'recorded';

const ROOT = '/university/research';
const project = (id: string) => `${ROOT}/${encodeURIComponent(id)}`;

async function page<T>(
  url: string,
  organizationId: string,
  cursor: string | null,
  extra: Record<string, string> = {}
): Promise<KeysetPage<T>> {
  const params = { organization_id: organizationId, ...extra, ...(cursor ? { cursor } : {}) };
  return (await backendApi.get<KeysetPage<T>>(url, { params })).data;
}

export const fetchEthicsRequests = (school: string, view: EthicsView, cursor: string | null) =>
  page<ProjectRow>(`${ROOT}/ethics/requests`, school, cursor, { view });

export const fetchEthicsApprovals = (school: string, projectId: string, cursor: string | null) =>
  page<EthicsApprovalRow>(`${project(projectId)}/ethics-approvals`, school, cursor);

export const fetchGrantProjects = (school: string, cursor: string | null) =>
  page<ProjectRow>(`${ROOT}/grants/projects`, school, cursor);

export const fetchDataGrants = (school: string, projectId: string, cursor: string | null) =>
  page<DataGrantRow>(`${project(projectId)}/grants`, school, cursor);

export const fetchGrantRecipients = (school: string, projectId: string, cursor: string | null) =>
  page<RecipientRow>(`${project(projectId)}/grant-recipients`, school, cursor);

async function send(url: string, body: { intent_id: string }) {
  await backendApi.post(url, body, { headers: { 'Idempotency-Key': body.intent_id } });
}

export interface EthicsContent {
  scope: string[];
  valid_from: string;
  valid_to?: string;
}

export const recordEthicsApproval = (projectId: string, content: EthicsContent, intentId: string) =>
  send(`${project(projectId)}/ethics-approvals`, { intent_id: intentId, ...content });

export const revokeEthicsApproval = (projectId: string, approvalId: string, intentId: string) =>
  send(`${project(projectId)}/ethics-approvals/${encodeURIComponent(approvalId)}/revoke`, {
    intent_id: intentId,
  });

export interface GrantContent {
  holder_user_id: string;
  purpose: string;
  valid_to: string;
}

export const issueDataGrant = (projectId: string, content: GrantContent, intentId: string) =>
  send(`${project(projectId)}/grants`, { intent_id: intentId, ...content });

export const revokeDataGrant = (projectId: string, grantId: string, intentId: string) =>
  send(`${project(projectId)}/grants/${encodeURIComponent(grantId)}/revoke`, {
    intent_id: intentId,
  });
