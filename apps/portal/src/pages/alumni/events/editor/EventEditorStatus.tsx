/**
 * Save/publish outcome states for the feature 46 editor (spec "States"):
 * refused (every missing contract named), conflict (409 shows both versions),
 * indeterminate (status check of the same intent; no repeat button), denied,
 * disabled, offline (connected-only), rate limited and error.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { AlumniEventProblem } from './alumniEventProblem';
import { versionsOf } from './alumniEventProblem';
import { STATE_COPY, codeLine, contractLines, intervalLine } from './alumniEventEditorCopy';

export interface ComparableFields {
  title: string;
  start: string;
  end: string;
  place: string;
  policy: string;
  fee: string;
}

interface Props {
  problem: AlumniEventProblem;
  yours: ComparableFields;
  server: ComparableFields | null;
  pending: boolean;
  onCheckStatus: () => void;
  onUseServerVersion: () => void;
}

const ROWS: Array<[keyof ComparableFields, string]> = [
  ['title', 'Title'],
  ['start', 'Start (school time)'],
  ['end', 'End (school time)'],
  ['place', 'Place reference'],
  ['policy', 'Policy version'],
  ['fee', 'Fee obligation reference'],
];

function ConflictPanel({ problem, yours, server, onUseServerVersion }: Omit<Props, 'pending' | 'onCheckStatus'>) {
  const { yours: base, current } = versionsOf(problem);
  return (
    <Alert severity="warning" role="alert" data-testid="editor-conflict">
      <AlertTitle>Someone saved a newer version</AlertTitle>
      You edited version {base ?? '?'}; the server now has version {current ?? '?'}. Nothing of yours was
      saved. Compare both, then continue from the server version.
      <Table size="small" aria-label="Your edit compared with the server version" sx={{ mt: 1 }}>
        <TableHead>
          <TableRow>
            <TableCell scope="col">Field</TableCell>
            <TableCell scope="col">Your edit (version {base ?? '?'})</TableCell>
            <TableCell scope="col">On the server (version {current ?? '?'})</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {ROWS.map(([key, label]) => {
            const differs = server ? server[key] !== yours[key] : false;
            return (
              <TableRow key={key}>
                <TableCell scope="row">{label}{differs ? ' (different)' : ''}</TableCell>
                <TableCell>{yours[key] || 'Not set'}</TableCell>
                <TableCell>{server ? server[key] || 'Not set' : 'Loading…'}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Button variant="outlined" onClick={onUseServerVersion} disabled={!server} sx={{ mt: 1, minHeight: 48 }}>
        Continue from the server version
      </Button>
    </Alert>
  );
}

export function EventEditorStatus({ problem, yours, server, pending, onCheckStatus, onUseServerVersion }: Props) {
  switch (problem.kind) {
    case 'conflict':
      return <ConflictPanel problem={problem} yours={yours} server={server} onUseServerVersion={onUseServerVersion} />;
    case 'indeterminate':
      return (
        <Alert
          severity="info"
          role="alert"
          data-testid="editor-indeterminate"
          action={
            <Button color="inherit" onClick={onCheckStatus} disabled={pending} sx={{ minHeight: 48 }}>
              Check status
            </Button>
          }
        >
          {STATE_COPY.indeterminate}
        </Alert>
      );
    case 'offline':
      return <Alert severity="warning" role="alert">{STATE_COPY.offline}</Alert>;
    case 'denied':
      return <Alert severity="error" role="alert">{STATE_COPY.denied}</Alert>;
    case 'disabled':
      return <Alert severity="info" role="alert">{STATE_COPY.disabled}</Alert>;
    case 'not_found':
      return <Alert severity="error" role="alert">{STATE_COPY.notFound}</Alert>;
    case 'rate_limited':
      return <Alert severity="warning" role="alert">{STATE_COPY.rateLimited}</Alert>;
    case 'intent_reused':
      return <Alert severity="warning" role="alert">{STATE_COPY.intentReused}</Alert>;
    case 'refused': {
      const contracts = contractLines(problem.missing);
      const interval = intervalLine(problem.intervalCode);
      return (
        <Alert severity="error" role="alert" data-testid="editor-refused">
          <AlertTitle>{codeLine(problem.code, 'The change was refused.')}</AlertTitle>
          {contracts.length > 0 && (
            <Box component="ul" sx={{ m: 0, pl: 2.5 }} aria-label="What is missing">
              {contracts.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </Box>
          )}
          {interval && <Box sx={{ mt: 0.5 }}>{interval}</Box>}
        </Alert>
      );
    }
    case 'invalid':
      return (
        <Alert severity="error" role="alert">
          {codeLine(problem.code, 'Some values were not accepted.')}
          {problem.fields.length > 0 && ` Fields: ${problem.fields.join(', ')}.`}
        </Alert>
      );
    default:
      return <Alert severity="error" role="alert">{codeLine(problem.code, problem.message)}</Alert>;
  }
}
