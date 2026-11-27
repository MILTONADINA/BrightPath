/**
 * Read-only "not enabled" view for feature 18 areas that the first release
 * profile does not admit (FR-005, FR-013): aid, payment plans and collection.
 * It offers no write action and calls no API; enabling an area needs an
 * approved release profile and policy, never a client flag.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { AdjustmentsPageShell } from './AdjustmentsStatus';

export function DisabledAreaNotice(props: {
  id: string;
  title: string;
  summary: string;
  parts: ReadonlyArray<readonly [string, string]>;
}) {
  const online = useOnlineStatus();
  return (
    <AdjustmentsPageShell id={props.id} title={props.title} description={props.summary} online={online}>
      <Alert severity="info" icon={<BlockIcon />} sx={{ my: 2 }}>
        <AlertTitle>Not enabled for your school</AlertTitle>
        This area is not part of the current release. Nothing can be submitted, decided or changed here.
        It does not change any access to learning, health or welfare services.
      </Alert>
      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        Parts of this area
      </Typography>
      <List aria-label={`${props.title}: parts and their status`}>
        {props.parts.map(([name, detail]) => (
          <ListItem key={name} disableGutters>
            <ListItemIcon>
              <BlockIcon />
            </ListItemIcon>
            <ListItemText primary={`${name}: not enabled`} secondary={detail} />
          </ListItem>
        ))}
      </List>
    </AdjustmentsPageShell>
  );
}
