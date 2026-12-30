/**
 * Decisions tab (feature-16 US-16.3): recorded decisions plus the commit panel.
 * If the decisions section is not visible the whole tab is denied; if the case
 * has no identified subject employee the commit panel is not offered.
 */
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import { DeniedState } from '../PageStates';
import { DecisionCommitPanel } from './DecisionCommitPanel';
import { RecordListTab } from './RecordListTab';
import { field, humanize } from './RecordListTab.helpers';
import { dateOf, type CaseWorkspace, type Section } from './workspaceModel';

export function DecisionsTab({
  ws,
  section,
  online,
  onChanged,
}: {
  ws: CaseWorkspace;
  section: Section;
  online: boolean;
  onChanged: () => void;
}) {
  if (!section.visible) return <DeniedState title="Decisions are not available to you" />;
  const findings = ws.sections.findings;
  const proposals = ws.sections.redundancy_proposals;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <RecordListTab
        section={section}
        label="Decisions"
        emptyTitle="No decision recorded"
        emptyBody="No decision has been made on this case."
        describe={(r) => ({
          title: humanize(field(r, 'decision_kind')) || 'Decision',
          detail: [dateOf(r, 'effective_at') ? `Takes effect ${dateOf(r, 'effective_at')}` : null].filter(Boolean).join(' · '),
        })}
      />
      <Divider />
      {ws.subjectStaffId ? (
        <DecisionCommitPanel
          staffId={ws.subjectStaffId}
          findings={findings?.visible ? findings.items : []}
          proposals={proposals?.visible ? proposals.items : []}
          knownMissingGates={ws.decisionMissingGates}
          online={online}
          onCommitted={onChanged}
          onRecheck={onChanged}
        />
      ) : (
        <DeniedState title="Recording a decision is not available on this case" />
      )}
    </Box>
  );
}
