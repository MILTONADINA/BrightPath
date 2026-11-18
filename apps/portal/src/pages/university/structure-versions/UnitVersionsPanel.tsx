import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  VERSION_CONFLICT,
  createVersion,
  errorCode,
  listVersions,
  newAttempt,
  publishVersion,
  type Attempt,
  type StructureVersion,
  type UnitKind,
} from './structureVersionsApi';

interface Props {
  kind: UnitKind;
  stableId: string;
}

type LoadState = 'loading' | 'ready' | 'error' | 'denied';

const nameOf = (v: StructureVersion) => v.faculty_name ?? v.department_name ?? '';
const codeOf = (v: StructureVersion) => v.faculty_code ?? v.department_code ?? '';

/**
 * FR-016 / FR-017 screen: draft creation and Publish are separate actions;
 * the history lists every immutable version; a concurrent change shows a
 * conflict banner and asks the editor to reload. Online-only (LB-18).
 */
export function UnitVersionsPanel({ kind, stableId }: Props) {
  const [state, setState] = useState<LoadState>('loading');
  const [versions, setVersions] = useState<StructureVersion[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [facultyVersionId, setFacultyVersionId] = useState('');
  const [conflict, setConflict] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<Attempt | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const page = await listVersions(kind, stableId);
      setVersions(page.data);
      setState('ready');
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      setState(status === 403 ? 'denied' : 'error');
    }
  }, [kind, stableId]);

  useEffect(() => {
    void load();
  }, [load]);

  const head = versions[0] ?? null;

  const submitDraft = async () => {
    if (!name.trim() || !code.trim()) return;
    setBusy(true);
    setMessage(null);
    attempt.current ??= newAttempt();
    const body: Record<string, unknown> =
      kind === 'faculty'
        ? { faculty_name: name, faculty_code: code }
        : { department_name: name, department_code: code, ...(facultyVersionId ? { faculty_version_id: facultyVersionId } : {}) };
    if (head) body.base_version_id = head.id;
    try {
      await createVersion(kind, stableId, attempt.current, body);
      attempt.current = null;
      setName('');
      setCode('');
      setConflict(false);
      setMessage('Draft saved. Publishing is a separate step.');
      await load();
    } catch (error) {
      if (errorCode(error) === VERSION_CONFLICT) {
        attempt.current = null;
        setConflict(true);
      } else {
        setMessage('The draft was not saved. Check the details and try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  const publish = async (version: StructureVersion) => {
    setBusy(true);
    try {
      await publishVersion(kind, stableId, version.id, newAttempt());
      setConflict(false);
      await load();
    } catch (error) {
      if (errorCode(error) === VERSION_CONFLICT) setConflict(true);
      else setMessage('The version was not published.');
    } finally {
      setBusy(false);
    }
  };

  if (state === 'loading')
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress aria-label="Loading versions" />
      </Box>
    );
  if (state === 'denied')
    return <Alert severity="info">You do not have permission to manage this structure.</Alert>;
  if (state === 'error')
    return (
      <Alert severity="error" action={<Button onClick={() => void load()}>Retry</Button>}>
        Versions could not be loaded. This screen needs a connection.
      </Alert>
    );

  return (
    <Stack spacing={2}>
      {conflict && (
        <Alert severity="warning" action={<Button onClick={() => { setConflict(false); void load(); }}>Reload</Button>}>
          Someone else changed this {kind} at the same time. Reload to see the latest version, then try again.
        </Alert>
      )}
      {message && <Alert severity="info">{message}</Alert>}
      <Typography variant="body2" color="text.secondary">
        A new version never changes access. Renaming keeps existing programme references unchanged.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} size="small" inputProps={{ maxLength: 255 }} />
        <TextField label="Code" value={code} onChange={(e) => setCode(e.target.value)} size="small" inputProps={{ maxLength: 50 }} />
        {kind === 'department' && (
          <TextField label="Faculty version (if required)" value={facultyVersionId} onChange={(e) => setFacultyVersionId(e.target.value)} size="small" />
        )}
        <Button variant="contained" onClick={() => void submitDraft()} disabled={busy}>
          {head ? 'Save new draft' : 'Save first draft'}
        </Button>
      </Stack>
      {versions.length === 0 ? (
        <Typography>No versions yet.</Typography>
      ) : (
        <Table size="small" aria-label="Version history">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {versions.map((version) => (
              <TableRow key={version.id}>
                <TableCell>{version.version_no}</TableCell>
                <TableCell>{nameOf(version)}</TableCell>
                <TableCell>{codeOf(version)}</TableCell>
                <TableCell>
                  <Chip size="small" label={version.publication_state === 'published' ? 'Published' : 'Draft'} />
                </TableCell>
                <TableCell>
                  {version.publication_state === 'draft' && version.id === head?.id && (
                    <Button size="small" onClick={() => void publish(version)} disabled={busy}>
                      Publish
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Stack>
  );
}
