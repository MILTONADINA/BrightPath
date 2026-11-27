/**
 * Per-store / data-class / hold outcomes of one deletion plan (feature 36
 * FR-019). Every state is written out in text (no colour-only state); a plan
 * with no counsel policy row says it keeps everything. Wording never claims
 * that anything was removed unless the server outcome is "purged", and even
 * then it reads as the server's recorded outcome for that store.
 */
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';

export interface DeletionPlanItem {
  id: string;
  data_class: string;
  store: string;
  planned_action: string;
  outcome: string;
  hold_ref: string | null;
  irreversible_omission: string | null;
  attempts: number;
}

export interface DeletionPlan {
  id: string;
  tenant_id: string;
  jurisdiction: string;
  state: 'dry_run' | 'executing' | 'partial' | 'completed' | string;
  purge_permitted: boolean;
  policy_ref: string | null;
  policy_version: string | null;
  holds_status: 'known' | 'unknown' | string;
  items: DeletionPlanItem[];
  version: number;
}

export const PLAN_STATE_LABEL: Record<string, string> = {
  dry_run: 'Dry run — nothing has changed',
  executing: 'In progress',
  partial: 'Partial — some stores are not reconciled yet',
  completed: 'Recorded as complete',
};

export const PLANNED_ACTION_LABEL: Record<string, string> = {
  retain_legal_hold: 'Kept — legal hold',
  retain_immutable_history: 'Kept — immutable history',
  retain_no_policy: 'Kept — no approved retention policy',
  retain_policy: 'Kept — retention policy',
  purge: 'Would be removed (not enabled)',
};

export const OUTCOME_LABEL: Record<string, string> = {
  not_started: 'Not started',
  retained: 'Kept',
  held: 'Kept under hold',
  purged: 'Recorded as removed from this store',
  failed: 'Failed — will resume',
  indeterminate: 'Unknown — needs reconciliation',
};

const STORE_LABEL: Record<string, string> = {
  auth: 'Sign-in accounts',
  database: 'Database',
  storage: 'File storage',
  search: 'Search index',
  event: 'Event stream',
  job: 'Background jobs',
  cache: 'Caches',
  device: 'Devices',
  provider: 'External providers',
  backup: 'Backups',
};

function label(map: Record<string, string>, key: string): string {
  return map[key] ?? key;
}

export default function DeletionPlanItemsTable({ plan }: { plan: DeletionPlan }) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1" component="h3">
        Plan {plan.id} — {label(PLAN_STATE_LABEL, plan.state)}
      </Typography>
      <Typography variant="body2">
        Jurisdiction: {plan.jurisdiction}. Retention policy: {plan.policy_ref ? `${plan.policy_ref} (version ${plan.policy_version ?? 'unknown'})` : 'none approved'}. Legal holds: {plan.holds_status === 'known' ? 'checked' : 'could not be confirmed'}.
      </Typography>
      {!plan.purge_permitted && (
        <Alert severity="info" role="status">
          No approved retention policy covers this tenant, so this plan keeps every store and data class.
        </Alert>
      )}
      {plan.holds_status !== 'known' && (
        <Alert severity="warning" role="status">
          Legal holds could not be confirmed, so everything a hold might cover is kept.
        </Alert>
      )}
      {plan.items.length === 0 ? (
        <Typography variant="body2">This plan lists no stores.</Typography>
      ) : (
        <TableContainer>
          <Table size="small" aria-label="Deletion plan outcomes by store and data class">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Store</TableCell>
                <TableCell scope="col">Data class</TableCell>
                <TableCell scope="col">Planned</TableCell>
                <TableCell scope="col">Outcome</TableCell>
                <TableCell scope="col">Hold</TableCell>
                <TableCell scope="col">Cannot be undone</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {plan.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{label(STORE_LABEL, item.store)}</TableCell>
                  <TableCell>{item.data_class === '*' ? 'All classes (no policy row)' : item.data_class}</TableCell>
                  <TableCell>{label(PLANNED_ACTION_LABEL, item.planned_action)}</TableCell>
                  <TableCell>
                    {label(OUTCOME_LABEL, item.outcome)}
                    {item.attempts > 0 ? ` (${item.attempts} attempt${item.attempts === 1 ? '' : 's'})` : ''}
                  </TableCell>
                  <TableCell>{item.hold_ref ?? '—'}</TableCell>
                  <TableCell>{item.irreversible_omission ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
}
