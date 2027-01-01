/**
 * feature-17 Linkage review (Screen Requirements, US-17.4, FR-015,
 * BP-EMPLOYMENT-IDENTITY-LINK-001): possible-duplicate signals and the proof
 * form. Matching names, emails, phone numbers or identification numbers never
 * link records and there is deliberately no merge control. Signals name the
 * two staff records and what kind of detail matched, never the details.
 * States: empty, pending, verified, denied, disabled and offline.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  EMPLOYMENT_LINKAGE_KINDS,
  EMPLOYMENT_LINKAGE_SCOPES,
  recordEmploymentLinkage,
  type EmploymentLinkageKind,
  type EmploymentListedLinkKind,
  type EmploymentLinkageScope,
  type HrDuplicateSignal,
  type HrLinkageListItem,
  type HrMatchClass,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import {
  EmploymentDenied,
  EmploymentDisabled,
  EmploymentEmpty,
  EmploymentErrorAlert,
  EmploymentLoading,
} from './EmploymentStatePanels';
import { wrapTextSx } from './EmploymentStatePanels.helpers';
import { LinkageMore } from './LinkageMore';
import { useDraftIntent } from './useDraftIntent';
import { isUuid, type FieldErrors } from './employmentForm';

/** What the container has loaded from the backend for one list. */
export type ReviewSource<T> =
  | { status: 'loading' }
  | { status: 'offline' }
  | {
      status: 'ready';
      data: readonly T[];
      truncated?: boolean;
      /** Reads the next page; absent on the last one. */
      onMore?: () => void;
      loadingMore?: boolean;
      moreError?: EmploymentError;
    }
  | { status: 'error'; error: EmploymentError; onRetry?: () => void };

export interface LinkageReviewProps {
  organizationId: string;
  online: boolean;
  /** GET /hr/linkages/possible-duplicates; defaults to an empty list. */
  signals?: ReviewSource<HrDuplicateSignal>;
  /** GET /hr/linkages (recorded, verified links); defaults to an empty list. */
  linkages?: ReviewSource<HrLinkageListItem>;
  /** Called after a link is recorded so the container can reload the list. */
  onRecorded?: () => void;
  /** False where the release refuses a link record (it needs a second person). */
  canRecord?: boolean;
}

const EMPTY_SOURCE = { status: 'ready', data: [] } as const;

const MATCH_LABELS: Record<HrMatchClass, string> = {
  email: 'email address',
  name: 'name',
  phone: 'phone number',
  national_id: 'national identification number',
};

const KIND_LABELS: Record<EmploymentListedLinkKind, string> = {
  person_account: 'Person to application account',
  person_employment: 'Person to employment',
  same_person: 'Two staff records of one person',
  employment_payee: 'Employment to payee',
};

const SCOPE_LABELS: Record<EmploymentLinkageScope, string> = {
  LEAF: 'This school only',
  TENANT: 'Whole organisation',
};

interface LinkDraft {
  kind: EmploymentLinkageKind;
  scope_kind: EmploymentLinkageScope;
  left_ref: string;
  right_ref: string;
  proof_ref: string;
  verified_by: string;
}

const EMPTY: LinkDraft = {
  kind: 'person_employment', scope_kind: 'LEAF', left_ref: '', right_ref: '', proof_ref: '', verified_by: '',
};

function validate(draft: LinkDraft): FieldErrors {
  const errors: FieldErrors = {};
  if (!isUuid(draft.left_ref)) errors.left_ref = 'Enter the first record reference.';
  if (!isUuid(draft.right_ref)) errors.right_ref = 'Enter the second record reference.';
  if (!isUuid(draft.verified_by)) errors.verified_by = 'Enter the verifier reference.';
  const proof = draft.proof_ref.trim();
  if (proof.length < 1 || proof.length > 200) errors.proof_ref = 'Enter the proof reference.';
  return errors;
}

/** Shared rendering of loading, offline, denied, disabled and error states. */
function sourceState<T>(source: ReviewSource<T>, what: string, offlineText: string): ReactNode | null {
  if (source.status === 'loading') return <EmploymentLoading label={`Loading ${what.toLowerCase()}…`} />;
  if (source.status === 'offline') return <EmploymentEmpty>{offlineText}</EmploymentEmpty>;
  if (source.status === 'error') {
    if (source.error.kind === 'disabled') return <EmploymentDisabled what={what} />;
    if (source.error.kind === 'denied') return <EmploymentDenied />;
    return <EmploymentErrorAlert error={source.error} onRetry={source.onRetry} />;
  }
  return null;
}

function describeSignal(s: HrDuplicateSignal): string {
  const parts = s.matching_classes.map((c) => MATCH_LABELS[c] ?? c).join(', ');
  return `Staff records of ${s.left_name ?? 'one person'} and ${s.right_name ?? 'another'} have the same ${parts}.`;
}

export function LinkageReview(props: LinkageReviewProps) {
  const { organizationId, online, signals = EMPTY_SOURCE, linkages = EMPTY_SOURCE, onRecorded, canRecord = true } = props;
  const [draft, setDraft] = useState<LinkDraft>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<EmploymentError | null>(null);
  const [pending, setPending] = useState(false);
  /** Links recorded in this session, shown until the reloaded list includes them. */
  const [recorded, setRecorded] = useState<HrLinkageListItem[]>([]);
  const intent = useDraftIntent();
  const set = (key: keyof LinkDraft, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors = validate(draft);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !online) return;
    const body = {
      kind: draft.kind,
      scope_kind: draft.scope_kind,
      organization_id: organizationId,
      left_ref: draft.left_ref.trim(),
      right_ref: draft.right_ref.trim(),
      proof_ref: draft.proof_ref.trim(),
      verified_by: draft.verified_by.trim(),
    };
    setPending(true);
    setError(null);
    try {
      const record = await recordEmploymentLinkage(intent.intentFor(body), body);
      setRecorded((list) => [
        { id: record.id, kind: record.kind, scope_kind: body.scope_kind, left_ref: body.left_ref,
          right_ref: body.right_ref, state: 'verified', created_at: null },
        ...list.filter((l) => l.id !== record.id),
      ]);
      onRecorded?.();
      setDraft(EMPTY);
      intent.reset();
    } catch (e: unknown) {
      setError(classifyEmploymentError(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Box component="section" aria-labelledby="linkage-review-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="linkage-review-heading" variant="h6" component="h3">Linkage review</Typography>
      <Typography variant="body2">
        Records are linked only by a recorded proof and a verifier. Matching names, emails or
        identification numbers never link or merge records, and there is no merge action.
      </Typography>

      <Box component="section" aria-labelledby="duplicate-signals-heading">
        <Typography id="duplicate-signals-heading" variant="subtitle1" component="h4">Possible duplicates</Typography>
        {sourceState(signals, 'Possible-duplicate review', 'Possible duplicates load when you are back online.') ??
          (signals.status === 'ready' && signals.data.length === 0 ? (
            <EmploymentEmpty>No possible-duplicate signals to review.</EmploymentEmpty>
          ) : signals.status === 'ready' ? (
            <Box component="ul" aria-label="Possible duplicates, pending review" sx={{ pl: 3, m: 0, display: 'grid', gap: 1 }}>
              {signals.data.map((s) => (
                <Typography component="li" variant="body2" key={`${s.left_staff_id}:${s.right_staff_id}`} sx={wrapTextSx}>
                  <strong>Pending review.</strong> {describeSignal(s)} Nothing has been linked or merged. If they are
                  the same person, record a link with its own proof; a second person confirms it.
                </Typography>
              ))}
            </Box>
          ) : null)}
        <LinkageMore source={signals} what="possible duplicates" />
      </Box>

      {!canRecord && (
        <Alert severity="info" role="note">
          Recording a link is not available in your school&apos;s release.
        </Alert>
      )}
      {canRecord && <Box component="form" noValidate onSubmit={(e) => void submit(e)} aria-label="Record a verified link" sx={{ display: 'grid', gap: 2 }}>
        {error && <EmploymentErrorAlert error={error} />}
        <TextField select label="Kind of link" required value={draft.kind} onChange={(e) => set('kind', e.target.value)}>
          {EMPLOYMENT_LINKAGE_KINDS.map((k) => <MenuItem key={k} value={k}>{KIND_LABELS[k]}</MenuItem>)}
        </TextField>
        <TextField select label="Applies to" required value={draft.scope_kind} onChange={(e) => set('scope_kind', e.target.value)}>
          {EMPLOYMENT_LINKAGE_SCOPES.map((s) => <MenuItem key={s} value={s}>{SCOPE_LABELS[s]}</MenuItem>)}
        </TextField>
        <TextField label="First record reference" required value={draft.left_ref}
          onChange={(e) => set('left_ref', e.target.value)} error={!!fieldErrors.left_ref} helperText={fieldErrors.left_ref} />
        <TextField label="Second record reference" required value={draft.right_ref}
          onChange={(e) => set('right_ref', e.target.value)} error={!!fieldErrors.right_ref} helperText={fieldErrors.right_ref} />
        <TextField label="Proof reference" required value={draft.proof_ref}
          onChange={(e) => set('proof_ref', e.target.value)} error={!!fieldErrors.proof_ref}
          helperText={fieldErrors.proof_ref ?? 'Where the proof is held, for example a file number.'}
          slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label="Verified by (someone other than you)" required value={draft.verified_by}
          onChange={(e) => set('verified_by', e.target.value)} error={!!fieldErrors.verified_by} helperText={fieldErrors.verified_by} />
        <Box>
          <Button type="submit" variant="contained" disabled={pending || !online}>Record verified link</Button>
        </Box>
      </Box>}

      {pending && <EmploymentLoading label="Recording link (pending)…" />}
      <Box component="section" aria-labelledby="verified-links-heading">
        <Typography id="verified-links-heading" variant="subtitle1" component="h4">Verified links</Typography>
        {sourceState(linkages, 'Recorded links', 'Recorded links load when you are back online.') ??
          (() => {
            const listed = linkages.status === 'ready' ? linkages.data : [];
            const all = [...recorded.filter((r) => !listed.some((l) => l.id === r.id)), ...listed];
            if (all.length === 0) return <EmploymentEmpty>No links recorded yet.</EmploymentEmpty>;
            return (
              <Box component="ul" aria-label="Verified links" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
                {all.map((v) => (
                  <Alert component="li" key={v.id} severity="success" sx={wrapTextSx}>
                    Verified link: {KIND_LABELS[v.kind] ?? v.kind}
                    {v.left_name && v.right_name ? ` (${v.left_name} and ${v.right_name})` : ''}.
                  </Alert>
                ))}
              </Box>
            );
          })()}
        <LinkageMore source={linkages} what="recorded links" />
      </Box>
    </Box>
  );
}
