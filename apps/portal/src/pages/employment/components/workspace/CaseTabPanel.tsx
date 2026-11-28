/**
 * Renders one case-workspace tab. Every tab has a denied state (section not
 * visible to the caller) and an empty state. Wording is neutral: a response,
 * investigation or finding is described by kind and date, never as guilt.
 */
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { AppealsTab } from './AppealsTab';
import { DecisionsTab } from './DecisionsTab';
import { EvidenceTab } from './EvidenceTab';
import { RecordListTab } from './RecordListTab';
import { field, humanize } from './RecordListTab.helpers';
import { dateOf, sectionFor, type CaseWorkspace, type WorkspaceTab } from './workspaceModel';
import { DeniedState } from '../PageStates';

export function CaseTabPanel({
  tab,
  ws,
  online,
  onChanged,
}: {
  tab: WorkspaceTab;
  ws: CaseWorkspace;
  online: boolean;
  onChanged: () => void;
}) {
  switch (tab) {
    case 'evidence':
      return <EvidenceTab caseId={ws.caseId} online={online} />;
    case 'responses':
      return (
        <RecordListTab
          section={sectionFor(ws, 'responses')}
          label="Responses"
          emptyTitle="No response recorded"
          emptyBody="The employee's response or accommodation request appears here once it is received."
          describe={(r) => ({
            title: humanize(field(r, 'response_kind')) || 'Response',
            detail: dateOf(r, 'received_at') ? `Received ${dateOf(r, 'received_at')}` : null,
          })}
        />
      );
    case 'investigation':
      return (
        <RecordListTab
          section={sectionFor(ws, 'investigation')}
          label="Investigations"
          emptyTitle="No investigation opened"
          emptyBody="An investigation is opened by a conflict-checked investigator."
          notice={
            <Alert severity="info" role="note">
              Allegations, history and any indicators shown elsewhere do not decide the outcome. Only a recorded finding by an
              authorised person does.
            </Alert>
          }
          describe={(r) => ({
            title: 'Investigation',
            detail: dateOf(r, 'opened_at', 'created_at') ? `Opened ${dateOf(r, 'opened_at', 'created_at')}` : null,
            status: field(r, 'status'),
          })}
        />
      );
    case 'findings':
      return (
        <RecordListTab
          section={sectionFor(ws, 'findings')}
          label="Findings"
          emptyTitle="No finding recorded"
          emptyBody="A finding exists only when an authorised person records one. Completing an investigation does not create it."
          describe={(r) => ({
            title: humanize(field(r, 'outcome')) || 'Finding',
            detail: [
              typeof r.version === 'number' ? `Version ${r.version}` : null,
              dateOf(r, 'recorded_at', 'created_at'),
            ]
              .filter(Boolean)
              .join(' · '),
            status: field(r, 'status'),
          })}
        />
      );
    case 'decisions':
      return <DecisionsTab ws={ws} section={sectionFor(ws, 'decisions')} online={online} onChanged={onChanged} />;
    case 'appeals':
      return <AppealsTab section={sectionFor(ws, 'appeals')} online={online} onChanged={onChanged} />;
    case 'exit': {
      const section = sectionFor(ws, 'exit');
      if (section.visible && !ws.subjectStaffId) return <DeniedState title="Exit work is not available on this case" />;
      return (
        <RecordListTab
          section={section}
          label="Exit records"
          emptyTitle="No exit recorded"
          emptyBody="No employment exit is linked to this case."
          describe={(r) => ({
            title: humanize(field(r, 'transition_type')) || 'Exit',
            detail: field(r, 'effective_date') ? `Effective ${field(r, 'effective_date')}` : null,
            action: (
              <Button
                size="small"
                variant="outlined"
                component={RouterLink}
                to={`/employment/staff/${encodeURIComponent(ws.subjectStaffId ?? '')}/exits/${encodeURIComponent(r.id)}`}
              >
                Open exit checklist
              </Button>
            ),
          })}
        />
      );
    }
    default:
      return <DeniedState />;
  }
}
