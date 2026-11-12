// Pure editor state for FR-008 / US-45.6. Everything here is derived from
// rows the SERVER returned (no read endpoint exists, see
// lib/api/alumni-success-stories.ts). The client mirrors the server's
// publication rule only to keep Publish disabled; the server re-checks and
// is authoritative (evaluateStoryPublication).
//
// Mentorship participation or consent is not an input anywhere in this file:
// it grants no editorial or media permission.

import type {
  StoryAudience,
  StoryBasis,
  StoryClaimVerification,
  StoryDraft,
  StoryField,
  StoryPublication,
  StorySubjectAuthority,
  StoryWithdrawal,
} from '@/lib/api/alumni-success-stories';

export interface StoryEditorState {
  draft: StoryDraft | null;
  /** Local mirror of the server story version (a correction increments it). */
  version: number;
  state: 'DRAFT' | 'PUBLISHED' | 'WITHDRAWN';
  claim: StoryClaimVerification | null;
  authority: StorySubjectAuthority | null;
  publication: StoryPublication | null;
}

export const EMPTY_EDITOR: StoryEditorState = {
  draft: null,
  version: 0,
  state: 'DRAFT',
  claim: null,
  authority: null,
  publication: null,
};

export const FIELD_LABEL: Record<StoryField, string> = {
  NAME: 'Name',
  GRADUATION_YEAR: 'Graduation year',
  PROGRAMME: 'Programme',
  HEADLINE: 'Headline',
  BODY: 'Story text',
};

export const AUDIENCE_LABEL: Record<StoryAudience, string> = {
  SCHOOL_STAFF: 'School staff only',
  SCHOOL_COMMUNITY: 'School community',
  PUBLIC: 'Public',
};

export const BASIS_LABEL: Record<StoryBasis, string> = {
  SUBJECT_CONSENT: 'Consent from the person in the story',
  LAWFUL_BASIS: 'Another lawful basis (recorded receipt)',
};

export function withDraft(draft: StoryDraft): StoryEditorState {
  const state = draft.state === 'PUBLISHED' || draft.state === 'WITHDRAWN' ? draft.state : 'DRAFT';
  return { ...EMPTY_EDITOR, draft, version: draft.version, state };
}

/** The claim covers the CURRENT story version (a correction makes it stale). */
export function claimCurrent(s: StoryEditorState): boolean {
  return !!s.draft && !!s.claim && s.claim.story_id === s.draft.id && s.claim.story_version === s.version;
}

/** An unrevoked subject authority for this story that approves at least one field. */
export function authorityCurrent(s: StoryEditorState): boolean {
  const a = s.authority;
  return (
    !!s.draft && !!a && a.story_id === s.draft.id && a.revoked_at === null && a.approved_fields.length > 0
  );
}

export function approvedFields(s: StoryEditorState): StoryField[] {
  return authorityCurrent(s) && s.authority ? s.authority.approved_fields : [];
}

/** End of the chosen local day as ISO-8601, or null when the date is invalid. */
export function expiryIso(date: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 0);
  if (Number.isNaN(d.getTime()) || d.getDate() !== Number(m[3])) return null;
  return d.toISOString();
}

export interface PublishSettings {
  audience: StoryAudience | '';
  fields: StoryField[];
  expiryDate: string;
}

export const EMPTY_SETTINGS: PublishSettings = { audience: '', fields: [], expiryDate: '' };

/** Plain-language reasons Publish is disabled; empty means it may be attempted. */
export function publishBlockers(s: StoryEditorState, p: PublishSettings, now: Date): string[] {
  const out: string[] = [];
  if (!s.draft) out.push('Save a draft first.');
  if (s.state === 'WITHDRAWN') out.push('The story has been withdrawn and cannot be published again.');
  if (s.state === 'PUBLISHED' && s.publication && !s.publication.withdrawn_at) {
    out.push('The story is already published.');
  }
  if (!claimCurrent(s)) out.push('The server has not confirmed a claim verification for this version.');
  if (!authorityCurrent(s)) out.push('The server has not confirmed a current subject consent or lawful basis.');
  if (!p.audience) out.push('Choose an audience.');
  const iso = expiryIso(p.expiryDate);
  if (!iso || Date.parse(iso) <= now.getTime()) out.push('Choose an expiry date in the future.');
  const approved = approvedFields(s);
  if (p.fields.length === 0) out.push('Choose at least one approved field.');
  if (p.fields.some((f) => !approved.includes(f))) out.push('Only approved fields can be published.');
  return out;
}

/** Keep only fields still approved (called when the authority changes). */
export function pruneFields(p: PublishSettings, s: StoryEditorState): PublishSettings {
  const approved = approvedFields(s);
  return { ...p, fields: p.fields.filter((f) => approved.includes(f)) };
}

export interface PreviewLine {
  field: StoryField;
  label: string;
  /** Null when the value lives in the alumni record the editor cannot read. */
  value: string | null;
}

/** Exactly the selected AND approved fields, in canonical order; nothing else. */
export function previewLines(s: StoryEditorState, fields: StoryField[]): PreviewLine[] {
  const approved = approvedFields(s);
  const order: StoryField[] = ['NAME', 'GRADUATION_YEAR', 'PROGRAMME', 'HEADLINE', 'BODY'];
  return order
    .filter((f) => fields.includes(f) && approved.includes(f))
    .map((field) => ({
      field,
      label: FIELD_LABEL[field],
      value: field === 'HEADLINE' ? (s.draft?.headline ?? null) : field === 'BODY' ? (s.draft?.body ?? null) : null,
    }));
}

/** Mirror of the server withdraw transition (service.withdraw). */
export function applyWithdrawal(s: StoryEditorState, w: StoryWithdrawal, at: Date): StoryEditorState {
  const publication = s.publication && !s.publication.withdrawn_at
    ? { ...s.publication, withdrawn_at: at.toISOString() }
    : s.publication;
  if (w.kind === 'CORRECTED') {
    // Back to DRAFT at a new version: the old claim no longer covers it.
    return { ...s, state: 'DRAFT', version: s.version + 1, publication };
  }
  return { ...s, state: 'WITHDRAWN', publication };
}

export function stateText(s: StoryEditorState): string {
  if (!s.draft) return 'Not saved yet';
  if (s.state === 'WITHDRAWN') return 'Withdrawn: no new disclosure. The record is kept.';
  if (s.state === 'PUBLISHED') return 'Published';
  return s.version > 1 ? `Draft (corrected, version ${s.version})` : 'Draft (not disclosed to anyone)';
}
