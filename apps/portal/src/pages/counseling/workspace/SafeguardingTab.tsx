/**
 * Safeguarding tab (US-10.5). Holds are their own restricted partition: the
 * list needs the safeguarding read capability plus the assignment, placing a
 * hold needs the hold capability, and release needs its own capability and is
 * refused while a legal hold exists. There is no legal-hold lift control (CTO
 * decision 2026-11-10). Holds show purpose and state only, never content.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { classifyCounselingError, newIntentId, type SafeguardingHold, counselingSaveText } from '@/lib/api/counseling-cases';
import {
  usePlaceSafeguardingHold,
  useReleaseSafeguardingHold,
  useSafeguardingHolds,
} from '@/hooks/useCounselingCases';
import {
  CounselingEmpty,
  CounselingQueryState,
  CounselingStatusChip,
  CursorPagerControls,
} from '../CounselingStates';
import { TOUCH_TARGET, useCursorPager, useOnlineStatus } from '../counseling-states.shared';

const PURPOSE_PATTERN = /^[a-z][a-z0-9_]{0,79}$/;
const REF_MAX = 120;

function HoldRow({ hold, onRelease }: { hold: SafeguardingHold; onRelease: (hold: SafeguardingHold) => void }) {
  return (
    <Stack component="li" direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Typography>{hold.purpose}</Typography>
      <CounselingStatusChip status={hold.state} />
      {hold.legal_hold ? <Typography sx={{ fontWeight: 600 }}>Legal hold</Typography> : null}
      <Typography sx={{ color: 'text.secondary' }}>
        Placed {new Date(hold.placed_at).toLocaleString()} under {hold.retention_authority_ref}
      </Typography>
      {hold.state === 'ACTIVE' ? (
        <Button onClick={() => onRelease(hold)} sx={TOUCH_TARGET} aria-label={`Release hold ${hold.purpose}`}>
          Release
        </Button>
      ) : null}
    </Stack>
  );
}

export default function SafeguardingTab({ caseId }: { caseId: string }) {
  const online = useOnlineStatus();
  const pager = useCursorPager();
  const holds = useSafeguardingHolds(caseId, pager.cursor);
  const place = usePlaceSafeguardingHold(caseId);
  const release = useReleaseSafeguardingHold(caseId);
  const placeIntent = useRef<string | null>(null);
  const releaseIntent = useRef<string | null>(null);
  const [purpose, setPurpose] = useState('');
  const [authorityRef, setAuthorityRef] = useState('');
  const [legalHold, setLegalHold] = useState(false);
  const [releasing, setReleasing] = useState<SafeguardingHold | null>(null);
  const [releaseRef, setReleaseRef] = useState('');

  const items = holds.data?.items ?? [];
  const placeFailure = place.error ? classifyCounselingError(place.error) : null;
  const releaseFailure = release.error ? classifyCounselingError(release.error) : null;
  const placeReady = PURPOSE_PATTERN.test(purpose) && Boolean(authorityRef.trim()) && !place.isPending;
  const editPlace = (apply: () => void) => {
    placeIntent.current = null;
    apply();
  };

  const onPlace = (event: FormEvent) => {
    event.preventDefault();
    if (!placeReady) return;
    placeIntent.current = placeIntent.current ?? newIntentId();
    place.mutate(
      {
        input: { purpose, retention_authority_ref: authorityRef.trim(), legal_hold: legalHold },
        intentId: placeIntent.current,
      },
      {
        onSuccess: () => {
          placeIntent.current = null;
          setPurpose('');
          setAuthorityRef('');
          setLegalHold(false);
        },
      }
    );
  };

  const onRelease = (event: FormEvent) => {
    event.preventDefault();
    if (!releasing || !releaseRef.trim()) return;
    releaseIntent.current = releaseIntent.current ?? newIntentId();
    release.mutate(
      { holdId: releasing.id, authorityRef: releaseRef.trim(), intentId: releaseIntent.current },
      {
        onSuccess: () => {
          releaseIntent.current = null;
          setReleasing(null);
          setReleaseRef('');
        },
      }
    );
  };

  return (
    <CounselingQueryState query={holds} area="Safeguarding evidence" online={online}>
      <Stack spacing={3}>
        <Stack spacing={1}>
          <Typography variant="h6" component="h2">
            Safeguarding holds
          </Typography>
          {items.length === 0 ? (
            <CounselingEmpty message="No safeguarding holds on this case." />
          ) : (
            <Stack component="ul" spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label="Safeguarding holds">
              {items.map((hold) => (
                <HoldRow
                  key={hold.id}
                  hold={hold}
                  onRelease={(h) => {
                    releaseIntent.current = null;
                    release.reset();
                    setReleasing(h);
                  }}
                />
              ))}
            </Stack>
          )}
          <CursorPagerControls
            page={pager.page}
            nextCursor={holds.data?.next_cursor ?? null}
            onNext={pager.next}
            onBack={pager.back}
          />
        </Stack>
        {releasing ? (
          <Stack component="form" spacing={1.5} onSubmit={onRelease} aria-label="Release a hold">
            <Typography variant="h6" component="h2">
              Release hold {releasing.purpose}
            </Typography>
            <TextField
              label="Release authority reference"
              value={releaseRef}
              onChange={(e) => {
                releaseIntent.current = null;
                setReleaseRef(e.target.value.slice(0, REF_MAX));
              }}
              required
            />
            {releaseFailure ? (
              <Alert severity="error" role="alert">
                {releaseFailure.code === 'COUNSELING.LEGAL_HOLD.ACTIVE'
                  ? 'A legal hold is active. The evidence cannot be released and nothing was changed.'
                  : releaseFailure.kind === 'denied'
                    ? 'You cannot release safeguarding holds.'
                    : counselingSaveText(release.error, 'The hold could not be released. Nothing was changed.')}
              </Alert>
            ) : null}
            <Stack direction="row" spacing={1}>
              <Button onClick={() => setReleasing(null)} sx={TOUCH_TARGET}>
                Cancel
              </Button>
              <Button type="submit" variant="contained" disabled={!releaseRef.trim() || release.isPending} sx={TOUCH_TARGET}>
                Release hold
              </Button>
            </Stack>
          </Stack>
        ) : null}
        <Divider />
        <Stack component="form" spacing={1.5} onSubmit={onPlace} aria-label="Place a hold">
          <Typography variant="h6" component="h2">
            Place a hold
          </Typography>
          <TextField
            label="Purpose code"
            value={purpose}
            onChange={(e) => editPlace(() => setPurpose(e.target.value.toLowerCase()))}
            error={purpose.length > 0 && !PURPOSE_PATTERN.test(purpose)}
            helperText="Lower-case letters, digits and underscores, for example safeguarding_evidence."
            required
          />
          <TextField
            label="Retention authority reference"
            value={authorityRef}
            onChange={(e) => editPlace(() => setAuthorityRef(e.target.value.slice(0, REF_MAX)))}
            required
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={legalHold}
                onChange={(e) => editPlace(() => setLegalHold(e.target.checked))}
                sx={TOUCH_TARGET}
              />
            }
            label="Legal hold (blocks release; no lift is available)"
          />
          {placeFailure ? (
            <Alert severity="error" role="alert">
              {placeFailure.kind === 'denied'
                ? 'You cannot place safeguarding holds on this case.'
                : counselingSaveText(place.error, 'The hold could not be placed. Nothing was changed.')}
            </Alert>
          ) : null}
          <Button type="submit" variant="contained" disabled={!placeReady} sx={{ ...TOUCH_TARGET, alignSelf: 'flex-start' }}>
            Place hold
          </Button>
        </Stack>
      </Stack>
    </CounselingQueryState>
  );
}
