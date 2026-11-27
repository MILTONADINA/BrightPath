/**
 * FR-014 / US-43.8: one assessment as the employee (or an in-scope assessor)
 * may see it: criteria, permitted evidence, ratings with reasons, the linked
 * version history, responses and appeals. In employee mode the response box
 * and appeal action are shown. Nothing here shows or implies a pay,
 * promotion, discipline or employment consequence.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import type { WorkLeaveAssessmentView } from '@/lib/api/work-leave/assessments';
import AssessmentCriteriaList from './AssessmentCriteriaList';
import AssessmentEmployeeActions from './AssessmentEmployeeActions';
import type { WorkLeaveError } from './workLeaveErrors';

interface AssessmentRecordViewProps {
  view: WorkLeaveAssessmentView;
  mode: 'employee' | 'assessor';
  online: boolean;
  onChanged: () => void;
  onDenied: (error: WorkLeaveError) => void;
}

function when(iso: string): string {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString() : iso;
}

export default function AssessmentRecordView({ view, mode, online, onChanged, onDenied }: AssessmentRecordViewProps) {
  const current = view.versions.find((v) => v.version === view.current_version) ?? view.versions[0];
  if (!current) {
    return <Alert severity="info" data-testid="assessment-empty">This assessment has no recorded version yet.</Alert>;
  }
  const appealedCurrent = view.appeals.some((a) => a.version === current.version);
  return (
    <Paper variant="outlined" sx={{ p: 2 }} aria-labelledby="assessment-title">
      <Typography id="assessment-title" component="h2" variant="h6">
        {view.purpose} assessment, version {current.version}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Recorded {when(current.recorded_at)}
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        This assessment does not change pay, promotion, discipline or employment. Any such step
        needs its own separate decision by a person.
        {mode === 'employee' && ' You can respond to this assessment and appeal it.'}
      </Alert>

      <AssessmentCriteriaList
        heading="Criteria and ratings"
        criteria={null}
        criteriaVersionLabel={`Criteria version ${current.criteria_version_id}`}
        ratings={current.ratings}
      />

      <Typography component="h3" variant="subtitle1" sx={{ mt: 2 }}>Reasons</Typography>
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{current.reasons}</Typography>

      <Typography component="h3" variant="subtitle1" sx={{ mt: 2 }}>Evidence used</Typography>
      {current.source_refs.length === 0 ? (
        <Typography variant="body2" data-testid="evidence-empty">No evidence was cited.</Typography>
      ) : (
        <List dense aria-label="Permitted evidence cited">
          {current.source_refs.map((s) => (
            <ListItem key={`${s.kind}-${s.ref}-${s.version}`} disableGutters>
              <ListItemText primary={`${s.kind}: ${s.ref}`} secondary={`Source version ${s.version}`} />
            </ListItem>
          ))}
        </List>
      )}

      <Divider sx={{ my: 2 }} />
      <Typography component="h3" variant="subtitle1">
        <HistoryOutlined aria-hidden fontSize="small" sx={{ verticalAlign: 'middle', mr: 0.5 }} />
        Version history
      </Typography>
      <List dense aria-label="Assessment versions">
        {view.versions.map((v) => (
          <ListItem key={v.version} disableGutters>
            <ListItemText
              primary={`Version ${v.version}${v.version === view.current_version ? ' (current)' : ''}`}
              secondary={v.corrects_version_id ? 'Correction linked to the previous version' : 'Original record'}
            />
          </ListItem>
        ))}
      </List>

      <Typography component="h3" variant="subtitle1" sx={{ mt: 1 }}>Responses</Typography>
      {view.responses.length === 0 ? (
        <Typography variant="body2" data-testid="responses-empty">No responses yet.</Typography>
      ) : (
        <List dense aria-label="Responses">
          {view.responses.map((r, i) => (
            <ListItem key={`${r.created_at}-${i}`} disableGutters alignItems="flex-start">
              <ListItemText
                primary={`${r.kind === 'ACCOMMODATION_REQUEST' ? 'Accommodation request' : 'Response'} on version ${r.version}`}
                secondary={r.body}
              />
            </ListItem>
          ))}
        </List>
      )}

      <Typography component="h3" variant="subtitle1" sx={{ mt: 1 }}>Appeals</Typography>
      {view.appeals.length === 0 ? (
        <Typography variant="body2" data-testid="appeals-empty">No appeals.</Typography>
      ) : (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {view.appeals.map((a, i) => (
            <Chip key={`${a.created_at}-${i}`} variant="outlined" label={`Version ${a.version}: ${a.state}`} />
          ))}
        </Box>
      )}

      {mode === 'employee' && (
        <AssessmentEmployeeActions
          assessmentId={view.id}
          version={current.version}
          appealed={appealedCurrent}
          online={online}
          onChanged={onChanged}
          onDenied={onDenied}
        />
      )}
    </Paper>
  );
}
