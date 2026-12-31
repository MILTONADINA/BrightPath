import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import type { ReleaseManifestItem } from '@/hooks/cohort-profiles/cohort-profiles-api';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { isOnline, newIntentId } from '@/pages/tenancy-lifecycle/lifecycle-screen-shared';
import {
  mutationErrorMessage,
  postIntent,
} from '@/pages/tenancy-lifecycle/platform/platform-lifecycle-shared';
import { useOperatorConfirmation } from '@/pages/tenancy-lifecycle/platform/useOperatorConfirmation';

type Action = 'Draft manifest' | 'Admit manifest' | 'Activate' | 'Suspend' | 'Revoke';
const targets = { Activate: 'ACTIVE', Suspend: 'SUSPENDED', Revoke: 'REVOKED' };
const edges: Record<string, Action[]> = {
  ACTIVE: ['Suspend', 'Revoke'],
  ADMITTED: ['Activate', 'Revoke'],
  SUSPENDED: ['Activate', 'Revoke'],
};

function parseSignatures(text: string) {
  const list: unknown = JSON.parse(text);
  if (!Array.isArray(list) || !list.length || list.length > 10) throw new Error();
  return list.map(({ key_id, algorithm, signature }) => {
    if (
      typeof key_id !== 'string' ||
      !key_id ||
      key_id.length > 128 ||
      algorithm !== 'ed25519' ||
      typeof signature !== 'string' ||
      !/^[A-Za-z0-9+/]{86}==$/.test(signature)
    )
      throw new Error();
    return { key_id, algorithm, signature };
  });
}

// Never stringify the parsed object: whitespace and line endings are signed too.
function readFile(file: File, done: (text: string | null) => void) {
  if (!file.size || file.size > 262144) return done(null);
  const reader = new FileReader();
  reader.onload = () => {
    try {
      if (!(reader.result instanceof ArrayBuffer)) throw new Error();
      done(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(reader.result));
    } catch {
      done(null);
    }
  };
  reader.onerror = () => done(null);
  reader.readAsArrayBuffer(file);
}

function SubmitDialog({
  action,
  row,
  onClose,
}: {
  action: Action;
  row?: ReleaseManifestItem;
  onClose: (saved: boolean) => void;
}) {
  const confirm = useOperatorConfirmation();
  const [intent] = useState(newIntentId);
  const [manifest, setManifest] = useState('');
  const [signatures, setSignatures] = useState<ReturnType<typeof parseSignatures>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const target =
    action === 'Draft manifest' || action === 'Admit manifest' ? null : targets[action];
  const ready =
    !busy && (row || manifest) && (action === 'Draft manifest' || signatures.length > 0);
  const pick = (file: File | undefined, signing: boolean) => {
    if (signing) setSignatures([]);
    else setManifest('');
    setError('');
    if (!file) return;
    setBusy(true);
    readFile(file, (text) => {
      try {
        if (!text) throw new Error();
        if (signing) setSignatures(parseSignatures(text));
        else {
          const data: unknown = JSON.parse(text);
          if (!data || typeof data !== 'object' || Array.isArray(data) || text.length > 65536)
            throw new Error();
          setManifest(text);
        }
      } catch {
        setError(
          signing
            ? 'Choose a JSON array of signed approvals.'
            : 'Choose a valid UTF-8 JSON manifest.'
        );
      } finally {
        setBusy(false);
      }
    });
  };
  async function submit() {
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      await confirm();
      if (row && target) {
        await postIntent(
          `/control/manifests/${row.id}/transitions`,
          {
            expected_state: row.state,
            target_state: target,
            signatures,
          },
          intent
        );
      } else if (action === 'Draft manifest') {
        await postIntent('/control/manifest-drafts', { manifest }, intent);
      } else if (action === 'Admit manifest') {
        await postIntent('/control/manifests', { manifest, signatures }, intent);
      } else return;
      onClose(true);
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onClose={busy ? undefined : () => onClose(false)}
      aria-labelledby="operator-manifest-title"
    >
      <DialogTitle id="operator-manifest-title">{action}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {row ? (
            <>
              <Typography>
                Sequence {row.sequence} · {row.cohort_key}. A person other than the drafter or
                admitter must submit this change.
              </Typography>
              <Typography>
                Sign this exact text outside the portal, then select the signatures file:
              </Typography>
              <Typography
                component="code"
                sx={{ overflowWrap: 'anywhere' }}
              >{`${row.manifest_digest}:${row.state}->${target}:${intent}`}</Typography>
            </>
          ) : (
            <>
              <Typography>
                Choose the exact manifest prepared for signing. A different operator must admit it.
                Admission does not activate it.
              </Typography>
              <label>
                Manifest file
                <input
                  aria-label="Manifest file"
                  disabled={busy}
                  type="file"
                  accept=".json"
                  onChange={(e) => pick(e.target.files?.[0], false)}
                />
              </label>
              {manifest && (
                <Typography
                  component="pre"
                  sx={{
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    maxHeight: 200,
                    overflow: 'auto',
                  }}
                >
                  {manifest}
                </Typography>
              )}
            </>
          )}
          {action !== 'Draft manifest' && (
            <label>
              Signatures file
              <input
                aria-label="Signatures file"
                disabled={busy}
                type="file"
                accept=".json"
                onChange={(e) => pick(e.target.files?.[0], true)}
              />
            </label>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={() => onClose(false)}>
          Cancel
        </Button>
        <Button disabled={!ready} onClick={() => void submit()}>
          Confirm and submit
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ManifestActions({ row }: { row?: ReleaseManifestItem }) {
  const mayDraft = useIsOperationAdmitted('release.manifest.draft');
  const mayAdmit = useIsOperationAdmitted('release.manifest.admit');
  const mayTransition = useIsOperationAdmitted('release.manifest.transition');
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState('');
  const client = useQueryClient();
  const actions: Action[] = [];
  if (row && mayTransition && Object.prototype.hasOwnProperty.call(edges, row.state))
    actions.push(...edges[row.state]);
  if (!row && mayDraft) actions.push('Draft manifest');
  if (!row && mayAdmit) actions.push('Admit manifest');
  return (
    <>
      {actions.map((label) => (
        <Button
          key={label}
          onClick={() => {
            setNotice('');
            setAction(label);
          }}
        >
          {label}
        </Button>
      ))}
      {notice && (
        <Alert severity="success" role="status">
          {notice}
        </Alert>
      )}
      {action && actions.includes(action) && isOnline() && (
        <SubmitDialog
          row={row}
          action={action}
          onClose={(saved) => {
            setAction(null);
            if (saved) {
              setNotice(
                action === 'Draft manifest'
                  ? 'Draft recorded. Another operator must admit it.'
                  : 'Release change recorded.'
              );
              void client.invalidateQueries({ queryKey: ['cohort-profiles', 'control'] });
            }
          }}
        />
      )}
    </>
  );
}
