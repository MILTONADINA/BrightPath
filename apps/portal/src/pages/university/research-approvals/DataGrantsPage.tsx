/** Research data grants, for the person the school named (feature 77 FR-037). */
import { fetchGrantProjects } from '@/lib/api/university/research-approvals';
import { ApprovalScreen } from './ApprovalScreen';
import { DataGrantProject } from './DataGrantProject';

export default function DataGrantsPage() {
  return (
    <ApprovalScreen
      title="Research data grants"
      intro="Approved projects of your school. A grant opens one purpose to one person until its end date, and you cannot grant to yourself."
      listKey={['research-grants', 'projects']}
      fetchProjects={fetchGrantProjects}
      emptyProjects="No approved project"
      detail={(school, project, online) => (
        <DataGrantProject school={school} project={project} online={online} />
      )}
    />
  );
}
