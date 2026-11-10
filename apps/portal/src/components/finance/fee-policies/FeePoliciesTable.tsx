import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import type { FeePolicyVersion } from '@/lib/api/financial/fee-policies';

interface Props {
  policies: FeePolicyVersion[];
  yearNames: Record<string, string>;
  gradeNames: Record<string, string>;
  currentUserId: string | undefined;
  canPublish: boolean;
  onEdit: (policy: FeePolicyVersion) => void;
  onPublish: (policy: FeePolicyVersion) => void;
}

function cohortLabel(policy: FeePolicyVersion, gradeNames: Record<string, string>): string {
  if (policy.cohort_all_grades) return 'All grades';
  if (policy.cohort_grade_level_id) return gradeNames[policy.cohort_grade_level_id] ?? 'One grade level';
  return 'Not set';
}

function dueLabel(policy: FeePolicyVersion): string {
  if (!policy.due_rule || policy.due_offset === null) return 'Not set';
  return `${policy.due_rule.replace(/_/g, ' ')} ${policy.due_offset}`;
}

export function FeePoliciesTable({ policies, yearNames, gradeNames, currentUserId, canPublish, onEdit, onPublish }: Props) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Fee policies">
        <TableHead>
          <TableRow>
            <TableCell>Policy</TableCell>
            <TableCell>Year</TableCell>
            <TableCell>Cohort</TableCell>
            <TableCell>Currency</TableCell>
            <TableCell>Due</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Items</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {policies.map((policy) => {
            const isDraft = policy.status === 'draft';
            const ownDraft = isDraft && policy.created_by === currentUserId;
            return (
              <TableRow key={`${policy.id}-${policy.revision}-${policy.version_no ?? 'draft'}`}>
                <TableCell>{policy.name}</TableCell>
                <TableCell>{yearNames[policy.academic_year_id] ?? '—'}</TableCell>
                <TableCell>{cohortLabel(policy, gradeNames)}</TableCell>
                <TableCell>{policy.currency ?? 'Not set'}</TableCell>
                <TableCell>{dueLabel(policy)}</TableCell>
                <TableCell>
                  {isDraft ? (
                    <Chip size="small" label={`Draft · revision ${policy.revision}`} />
                  ) : (
                    <Chip size="small" color="success" label={`Published · version ${policy.version_no}`} />
                  )}
                </TableCell>
                <TableCell>
                  {isDraft ? (
                    <Typography variant="body2">{policy.fee_structure_ids.length} selected</Typography>
                  ) : (
                    <Typography variant="body2">
                      {policy.lines.map((line) => `${line.name} ${line.amount}`).join(', ') || 'None'}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  {isDraft && (
                    <>
                      <Button size="small" onClick={() => onEdit(policy)}>Edit</Button>
                      <Tooltip title={ownDraft ? 'You drafted this policy; another finance approver must publish it.' : ''}>
                        <span>
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={!canPublish || ownDraft}
                            onClick={() => onPublish(policy)}
                          >
                            Publish
                          </Button>
                        </span>
                      </Tooltip>
                    </>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
