import { Button } from '@mui/material';
import { Link, useInRouterContext } from 'react-router-dom';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { APPROVERS_PATH } from './approvers-api';

/** The way in to naming approvers, from School access (BP-GRANT-ISSUE-001). */
export function ApproversEntry() {
  const routed = useInRouterContext();
  if (!routed || !portalRouteInBuild(APPROVERS_PATH)) return null;
  return (
    <Button
      component={Link}
      to={APPROVERS_PATH}
      variant="outlined"
      sx={{ minHeight: 48, alignSelf: 'flex-start' }}
    >
      School approvers
    </Button>
  );
}
