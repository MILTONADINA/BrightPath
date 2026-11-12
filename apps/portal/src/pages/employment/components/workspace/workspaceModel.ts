/**
 * Reads the restricted-reviewer case workspace payload
 * (GET /staff/employment-complaints/:id/workspace, built by another feature-16
 * group). Contract assumed here and recorded in the stage wiring.md:
 *
 *   { case: { id, status, received_on }, subject_staff_id,
 *     responses | investigations | findings | decisions | appeals | exits:
 *       array (visible, possibly empty) | null or absent (not visible to caller),
 *     redundancy_proposals?: array | null,
 *     decision_missing_gates?: string[] }
 *
 * Deny by default: a section that is not an array is treated as denied, never as
 * "empty", so a missing projection can never look like "nothing happened".
 */
export const WORKSPACE_TABS = [
  'evidence',
  'responses',
  'investigation',
  'findings',
  'decisions',
  'appeals',
  'exit',
] as const;
export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];

export const TAB_LABELS: Record<WorkspaceTab, string> = {
  evidence: 'Evidence',
  responses: 'Responses',
  investigation: 'Investigation',
  findings: 'Findings',
  decisions: 'Decisions',
  appeals: 'Appeals',
  exit: 'Exit',
};

/** Workspace payload key for each list tab (evidence has its own route). */
export const SECTION_KEYS: Record<Exclude<WorkspaceTab, 'evidence'>, string> = {
  responses: 'responses',
  investigation: 'investigations',
  findings: 'findings',
  decisions: 'decisions',
  appeals: 'appeals',
  exit: 'exits',
};

export type WorkspaceRecord = Record<string, unknown> & { id: string };
export type Section = { visible: false } | { visible: true; items: WorkspaceRecord[] };

export interface CaseWorkspace {
  caseId: string;
  caseStatus: string | null;
  receivedOn: string | null;
  subjectStaffId: string | null;
  decisionMissingGates: string[];
  sections: Record<string, Section>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function toSection(value: unknown): Section {
  if (!Array.isArray(value)) return { visible: false };
  const items = value.filter((v): v is WorkspaceRecord => isRecord(v) && typeof v.id === 'string');
  return { visible: true, items };
}

export function parseWorkspace(payload: unknown, caseId: string): CaseWorkspace {
  const ws = isRecord(payload) ? payload : {};
  const header = isRecord(ws.case) ? ws.case : {};
  const sections: Record<string, Section> = {};
  for (const key of [...Object.values(SECTION_KEYS), 'redundancy_proposals']) {
    sections[key] = toSection(ws[key]);
  }
  const gates = Array.isArray(ws.decision_missing_gates)
    ? ws.decision_missing_gates.filter((g): g is string => typeof g === 'string')
    : [];
  return {
    caseId: str(header.id) ?? caseId,
    caseStatus: str(header.status),
    receivedOn: str(header.received_on),
    subjectStaffId: str(ws.subject_staff_id),
    decisionMissingGates: gates,
    sections,
  };
}

export function sectionFor(ws: CaseWorkspace, tab: Exclude<WorkspaceTab, 'evidence'>): Section {
  return ws.sections[SECTION_KEYS[tab]] ?? { visible: false };
}

/** Short, non-identifying label for a record id. */
export function shortRef(id: string): string {
  return `#${id.slice(0, 8)}`;
}

/** Formats a date/time field value for display, or null when absent. */
export function dateOf(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const v = record[key];
    if (typeof v === 'string' && v) return v.length > 10 ? new Date(v).toLocaleString() : v;
  }
  return null;
}
