/**
 * Read-only version history of one assessment definition (US-02.2). Versions are never edited in
 * place. States: loading, empty ("Only one version exists"), denied, error with retry.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { httpStatus, type KeysetPage } from './assessment-screen-shared';
import {
  exactOrNotEntered,
  type AssessmentDefinitionVersion,
} from './assessment-definition-draft';

interface Props {
  definitionId: string;
  title: string;
  onClose: () => void;
}

export default function AssessmentVersionHistory({ definitionId, title, onClose }: Props) {
  const query = useQuery({
    queryKey: ['assessment-definition-versions', definitionId],
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentDefinitionVersion>>(
        `/academic/assessments/${definitionId}/versions`,
        { params: { limit: 100 } }
      );
      return response.data;
    },
  });
  const versions = query.data?.items ?? [];

  let body;
  if (query.isPending) {
    body = <Skeleton variant="rounded" height={96} aria-label="Loading version history" />;
  } else if (query.isError) {
    body =
      httpStatus(query.error) === 403 || httpStatus(query.error) === 404 ? (
        <Alert severity="warning">You do not have permission to view this history.</Alert>
      ) : (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          The version history could not be loaded.
        </Alert>
      );
  } else {
    body = (
      <>
        {versions.length <= 1 && <Alert severity="info">Only one version exists</Alert>}
        <List aria-label="Versions">
          {versions.map((v) => (
            <ListItem key={v.version} divider>
              <ListItemText
                primary={`Version ${v.version}${
                  v.supersedes_version ? ` (supersedes version ${v.supersedes_version})` : ''
                }`}
                secondary={[
                  `Assessment date ${v.assessment_date}`,
                  `Maximum ${exactOrNotEntered(v.max_score)} ${v.unit}`,
                  `Weight ${exactOrNotEntered(v.weight)}`,
                  `Responsible people ${v.responsible_actor_ids.length}`,
                ].join(' · ')}
              />
            </ListItem>
          ))}
        </List>
        {query.data?.has_more && (
          <Alert severity="info">Versions after the first 100 are not shown.</Alert>
        )}
      </>
    );
  }

  return (
    <Dialog open onClose={onClose} aria-labelledby="version-history-title" fullWidth maxWidth="sm">
      <DialogTitle id="version-history-title">Version history: {title}</DialogTitle>
      <DialogContent>{body}</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
