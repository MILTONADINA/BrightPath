/**
 * Level structure (feature 24, US-24.1; FR-007, FR-012). Version timeline with
 * the version in force, effective dates and the institution type. A school with
 * no structure can create its first version from an admitted variant; the
 * prior versions stay visible and unchanged. Online-only (FR-006).
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  createLevelStructure,
  fetchLocalePolicyView,
  localePolicyErrorKind,
  newLocalePolicyIntentId,
} from '@/lib/api/locale-policy';
import { EmptyState, FailureState, LoadingState, OfflineBanner } from './LocalePolicyScreenState';
import { writeOutcomeUnknown } from './degradedRules';
import { useLevelReads } from './useLevelReads';
import { LevelSupersedeAction } from './LocaleTransitionActions';
import { variantError } from './schemaVariantsApi';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The server answered and refused: nothing was saved, and the cause is named (BP-GLOBAL-AC-005). */
const SAVE_REFUSED = {
  conflict: 'This school already has a level structure, or it changed since you opened it. Reload and try again.',
  disabled: 'Saving a level structure is not available for your school yet. Nothing was saved.',
  denied: 'You do not have permission to change the level structure for this school. Nothing was saved.',
  error: 'The level structure was not saved. Check the values and try again.',
} as const;

/** One level per line: CODE, Name. Order of lines gives the ordinal. */
function parseLevels(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [code, ...rest] = line.split(',');
      return { code: code.trim(), name: rest.join(',').trim(), ordinal: index + 1 };
    });
}

export default function LevelStructuresPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryClient = useQueryClient();
  const [variantId, setVariantId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [levelsText, setLevelsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  // A lost response is indeterminate, not a failure: the same intent is retried.
  const [saveUnconfirmed, setSaveUnconfirmed] = useState(false);
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  // One intent per open form: a retry after a lost response reuses it.
  const [intentId, setIntentId] = useState(newLocalePolicyIntentId);

  const reads = useLevelReads(organizationId);
  const { online, structures, inForce, rows, listCurrent, choices, variantsCurrent } = reads;

  const view = useQuery({
    queryKey: ['locale-policy-view', organizationId],
    enabled: Boolean(organizationId) && online,
    queryFn: () => fetchLocalePolicyView(organizationId as string),
    retry: false,
  });
  const reread = () => {
    void queryClient.invalidateQueries({ queryKey: ['locale-level-structures', organizationId] });
    void queryClient.invalidateQueries({ queryKey: ['locale-level-in-force', organizationId] });
  };

  const create = useMutation({
    mutationFn: createLevelStructure,
    onSuccess: (row) => {
      setIntentId(newLocalePolicyIntentId());
      setSavedVersion(row.version_no);
      reread();
    },
    onError: (error) => {
      if (writeOutcomeUnknown(error)) {
        setSaveUnconfirmed(true);
        reread();
        return;
      }
      // A refusal names its own cause; "check the values" is only for an invalid entry.
      setFormError(SAVE_REFUSED[localePolicyErrorKind(error)]);
    },
  });

  const draft = { variantId, effectiveFrom, levelsText };
  const markSaved = useUnsavedDraft(draft, create.isPending || saveUnconfirmed);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSaveUnconfirmed(false);
    setSavedVersion(null);
    const levels = parseLevels(levelsText);
    // Nothing is written against a list that was not read in this online period.
    if (!organizationId || !listCurrent) return;
    if (!variantId) return setFormError('Choose the variant your school has adopted.');
    if (!DATE_PATTERN.test(effectiveFrom)) return setFormError('Enter the effective date as YYYY-MM-DD.');
    if (levels.length === 0 || levels.some((l) => !l.code || !l.name)) {
      return setFormError('Enter one level per line as CODE, Name.');
    }
    create.mutate({
      intent_id: intentId,
      organization_id: organizationId,
      schema_variant_id: variantId,
      effective_from: effectiveFrom,
      levels,
    }, { onSuccess: () => markSaved(draft) });
  };

  const current = rows.find((s) => s.status === 'current');
  return (
    <Box component="main" aria-labelledby="level-structure-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="level-structure-title" variant="h4" component="h1" gutterBottom>
        Level structure
      </Typography>
      <OfflineBanner online={online} />
      {/* FR-006: outside the form, which goes while the list is unread or once the write shows in it. */}
      {saveUnconfirmed && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          We could not confirm whether the level structure was saved.{' '}
          {!listCurrent && 'Reload the list to check. Nothing is saved twice.'}
          {listCurrent && rows.length > 0 && 'The list shows what is saved now.'}
          {listCurrent && rows.length === 0 && 'Press Save again with the same entries to check. Nothing is saved twice.'}
        </Alert>
      )}
      {savedVersion !== null && (
        <Alert severity="success" role="status" sx={{ mb: 2 }}>
          Level structure saved as version {savedVersion}.
        </Alert>
      )}
      {view.data && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Institution type: {view.data.institution_type}. Named curricula are examples only and never
          configure your school by default.
        </Alert>
      )}
      {reads.answer && (
        <Typography variant="body2" role="status" sx={{ mb: 2 }}>
          {reads.answer.version
            ? `In force on ${reads.answer.on_date} (school date): version ${reads.answer.version.version_no}.`
            : `No level structure version is in force on ${reads.answer.on_date} (school date).`}
        </Typography>
      )}
      {reads.checking && (
        <Typography variant="body2" role="status" sx={{ mb: 2 }}>
          Checking which version is in force today…
        </Typography>
      )}
      {/* One alert when the list read fails too: the list's own says it. */}
      {online && reads.variants.isError && !structures.isError && (
        <Box sx={{ mb: 2 }}>
          <Alert severity="error" role="alert">
            {variantError(reads.variants.error, 'Could not load. Try again.')}
          </Alert>
          <Button size="small" onClick={() => void reads.variants.refetch()}>
            Load variants again
          </Button>
        </Box>
      )}
      {reads.moreVariants && (
        <Typography variant="body2" role="status" sx={{ mb: 2 }}>
          Showing the first 100 variants.
        </Typography>
      )}
      {/* One alert when both reads fail: the list's own says it. */}
      {reads.failed && !structures.isError && (
        <Box sx={{ mb: 2 }}>
          <FailureState error={inForce.error} />
          <Button size="small" onClick={() => void inForce.refetch()}>
            Check in force again
          </Button>
        </Box>
      )}
      {online && !listCurrent && !structures.isError && organizationId && (
        <LoadingState label="Loading level structure versions" />
      )}
      {structures.isError && (
        <>
          <FailureState error={structures.error} />
          <Button size="small" onClick={() => void structures.refetch()}>
            Reload the list
          </Button>
        </>
      )}
      {/* FR-006: empty is stated only by a read that succeeded and is not being asked again. */}
      {listCurrent && !structures.isFetching && rows.length === 0 && <EmptyState>No levels yet.</EmptyState>}
      {listCurrent && rows.length > 0 && (
        <Stack component="ol" aria-label="Level structure versions" spacing={2} sx={{ pl: 0, listStyle: 'none' }}>
          {rows.map((s) => (
            <Box component="li" key={s.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
              <Typography component="h2" variant="h6">
                Version {s.version_no} — {s.status === 'current' ? 'In force' : 'Superseded'}
              </Typography>
              <Typography variant="body2">
                From {s.effective_from}
                {s.effective_to ? ` until ${s.effective_to}` : ''}
              </Typography>
              <Box component="ul" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
                {s.levels.map((l) => (
                  <li key={l.id}>
                    {l.code} — {l.name}
                  </li>
                ))}
              </Box>
            </Box>
          ))}
        </Stack>
      )}
      {/* Outside the list, which is hidden offline: an open draft must stay on screen. */}
      {current && organizationId && <LevelSupersedeAction key={current.id} row={current}
        organizationId={organizationId} online={listCurrent && variantsCurrent} variants={choices} onUnknown={reread}
        // The dialog is keyed by the current row and goes with it: the page keeps the confirmation.
        onConfirmed={(row) => { setSavedVersion(row.version_no); reread(); }} />}
      {structures.isSuccess && rows.length === 0 && (
        <Box component="form" noValidate onSubmit={submit} aria-labelledby="create-structure-title" sx={{ mt: 3 }}>
          <Typography id="create-structure-title" component="h2" variant="h6" gutterBottom>
            Create the first version
          </Typography>
          <Stack spacing={2} sx={{ maxWidth: 560 }}>
            <TextField
              select
              label="Adopted variant"
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
              helperText={variantsCurrent && choices.length === 0 ? 'No variant is available for this institution type yet.' : ' '}
            >
              {choices.map((v) => (
                <MenuItem key={v.id} value={v.id}>
                  {v.name} (version {v.version})
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Effective from (YYYY-MM-DD)"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              inputProps={{ inputMode: 'numeric' }}
            />
            <TextField
              label="Levels, one per line as CODE, Name"
              value={levelsText}
              onChange={(e) => setLevelsText(e.target.value)}
              multiline
              minRows={4}
            />
            {formError && (
              <Alert severity="error" role="alert">
                {formError}
              </Alert>
            )}
            <Button type="submit" variant="contained" disabled={!listCurrent || create.isPending}>
              {create.isPending ? 'Saving…' : 'Save level structure'}
            </Button>
          </Stack>
        </Box>
      )}
    </Box>
  );
}
