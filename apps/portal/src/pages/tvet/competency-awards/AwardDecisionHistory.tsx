/**
 * Award decision history (FR-013). Decisions are immutable; a correction or
 * withdrawal is a new record that supersedes the previous one, and both stay
 * visible. Read-only: there is no edit or delete action.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import type { CompetencyAwardDecision } from '../competency-attempts/competency-contract';
import { DECISION_LABELS, shortRef } from '../competency-attempts/competency-copy';

export interface AwardDecisionHistoryProps {
  decisions: CompetencyAwardDecision[];
  isPending: boolean;
  /** The history read is unavailable; only decisions recorded in this session are listed. */
  partial: boolean;
}

/** Newest first; the newest record is the base of the next decision. */
export function orderDecisions(decisions: CompetencyAwardDecision[]): CompetencyAwardDecision[] {
  return [...decisions].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function latestDecisionId(decisions: CompetencyAwardDecision[]): string | null {
  const superseded = new Set(decisions.map((d) => d.supersedes).filter(Boolean));
  const heads = decisions.filter((d) => !superseded.has(d.id));
  return orderDecisions(heads)[0]?.id ?? null;
}

function evidenceCount(evidence: unknown): number | null {
  if (Array.isArray(evidence)) return evidence.length;
  if (evidence && typeof evidence === 'object') {
    const ids = (evidence as { outcome_ids?: unknown; evidenceOutcomeIds?: unknown }).outcome_ids ??
      (evidence as { evidenceOutcomeIds?: unknown }).evidenceOutcomeIds;
    if (Array.isArray(ids)) return ids.length;
  }
  return null;
}

export function AwardDecisionHistory({ decisions, isPending, partial }: AwardDecisionHistoryProps) {
  if (isPending) return <Skeleton variant="rounded" height={120} aria-label="Loading decision history" />;
  const ordered = orderDecisions(decisions);
  const supersededBy = new Map<string, string>();
  for (const d of ordered) if (d.supersedes) supersededBy.set(d.supersedes, d.id);
  return (
    <Box component="section" aria-labelledby="decision-history-heading">
      <Typography id="decision-history-heading" variant="h6" component="h2">Decision history</Typography>
      {partial && (
        <Alert severity="info" sx={{ my: 1 }}>
          The full decision history could not be loaded. Only decisions recorded in this session are shown.
        </Alert>
      )}
      {ordered.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No award decision has been recorded.</Typography>
      ) : (
        <Box component="ol" sx={{ m: 0, pl: 3 }}>
          {ordered.map((d) => {
            const count = evidenceCount(d.evidence_set);
            const replacedBy = supersededBy.get(d.id);
            return (
              <Box component="li" key={d.id} sx={{ py: 1 }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{DECISION_LABELS[d.decision] ?? d.decision}</Typography>
                  <Typography variant="body2" color="text.secondary">{new Date(d.created_at).toLocaleString()}</Typography>
                  {replacedBy ? (
                    <Chip size="small" variant="outlined" label={`Superseded by ${shortRef(replacedBy)}`} />
                  ) : (
                    <Chip size="small" color="primary" variant="outlined" label="Current" />
                  )}
                </Box>
                <Typography variant="body2">Reason: {d.reason}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Rule {shortRef(d.rule_version_id)}
                  {count !== null ? `; evidence set of ${count} component outcomes` : ''}
                  {d.supersedes ? `; supersedes ${shortRef(d.supersedes)}` : ''}; record {shortRef(d.id)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
