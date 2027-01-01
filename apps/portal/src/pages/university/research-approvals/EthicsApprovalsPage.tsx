/** Ethics approvals, for the person the school named (feature 77 FR-035, FR-036). */
import { useState } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { fetchEthicsRequests, type EthicsView } from '@/lib/api/university/research-approvals';
import { ApprovalScreen } from './ApprovalScreen';
import { EthicsProject } from './EthicsProject';

export default function EthicsApprovalsPage() {
  const [view, setView] = useState<EthicsView>('waiting');
  return (
    <ApprovalScreen
      key={view}
      title="Ethics approvals"
      intro="Projects of your school that wait for an ethics approval. An approval you record never covers your own project."
      listKey={['research-ethics', 'requests', view]}
      fetchProjects={(school, cursor) => fetchEthicsRequests(school, view, cursor)}
      emptyProjects={view === 'waiting' ? 'Nothing waits for you' : 'No approved project'}
      filter={
        <ToggleButtonGroup
          exclusive
          value={view}
          onChange={(_, next: EthicsView | null) => next && setView(next)}
          sx={{ mb: 1 }}
        >
          <ToggleButton value="waiting">Waiting</ToggleButton>
          <ToggleButton value="recorded">Approved</ToggleButton>
        </ToggleButtonGroup>
      }
      detail={(school, project, online) => (
        <EthicsProject school={school} project={project} online={online} />
      )}
    />
  );
}
