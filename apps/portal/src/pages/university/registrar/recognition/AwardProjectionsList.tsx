/**
 * FR-021 / US-90.11: a learner's award projections. Each row shows the award, the rule
 * version it was evaluated under, its audience and whether it was published or withheld
 * with the reason. A row counts as published only when the server marked it published
 * AND recognised; everything else renders as withheld.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { isProjectionPublished } from '@/lib/api/academic-decisions';
import { useAwardProjections } from '@/hooks/useAcademicDecisions';
import { DecisionEmpty, DecisionErrorNotice, DecisionSkeleton } from '@/pages/tertiary/standing/decision-states';
import { formatDateTime } from '@/pages/tertiary/standing/standing-labels';
import { EvaluateProjectionDialog } from './EvaluateProjectionDialog';
import { withheldReasonText } from './recognition-labels';

export function AwardProjectionsList({ studentId, online }: { studentId: string; online: boolean }) {
  const projections = useAwardProjections(studentId);
  const [evaluateOpen, setEvaluateOpen] = useState(false);
  const rows = projections.data ?? [];

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>Award projections</Typography>
        <Button variant="outlined" size="small" disabled={!online} onClick={() => setEvaluateOpen(true)}>
          Evaluate award projection
        </Button>
      </Box>

      {projections.isLoading && <DecisionSkeleton label="Loading award projections" />}
      {projections.error && (
        <DecisionErrorNotice error={projections.error}
          onRetry={() => void projections.refetch()} onReload={() => void projections.refetch()} />
      )}
      {!projections.isLoading && !projections.error && rows.length === 0 && (
        <DecisionEmpty title="No award projections"
          body="Nothing is recognised or published for this learner. Reaching a GPA publishes nothing on its own." />
      )}

      {rows.length > 0 && (
        <Table size="small" aria-label="Award projections">
          <TableHead>
            <TableRow>
              <TableCell>Award</TableCell>
              <TableCell>Rule version</TableCell>
              <TableCell>Audience</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Evaluated</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const published = isProjectionPublished(row);
              return (
                <TableRow key={row.id} data-testid={`award-projection-${row.id}`}>
                  <TableCell>{row.award_code} <Typography component="span" variant="caption" color="text.secondary">(v{row.projection_no})</Typography></TableCell>
                  <TableCell>v{row.rule_version_no}</TableCell>
                  <TableCell>{published ? row.audience : 'None'}</TableCell>
                  <TableCell>
                    {published ? (
                      <Chip size="small" color="success" label="Published" />
                    ) : (
                      <Box sx={{ display: 'grid', gap: 0.5 }}>
                        <Chip size="small" color="default" label="Withheld" sx={{ justifySelf: 'start' }} />
                        <Typography variant="caption">{withheldReasonText(row.withheld_reason)}</Typography>
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>{formatDateTime(row.created_at)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <EvaluateProjectionDialog open={evaluateOpen} studentId={studentId} online={online}
        onClose={() => setEvaluateOpen(false)} onEvaluated={() => void projections.refetch()} />
    </Box>
  );
}
