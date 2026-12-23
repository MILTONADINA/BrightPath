import { Button } from '@mui/material';
import { Link as RouterLink, useInRouterContext } from 'react-router-dom';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { NAMED_APPROVERS_PATH } from './grant-access';

/** The way into Named approvers; absent from a build that has no such screen. */
export function NamedApproversLink() {
  const inRouter = useInRouterContext();
  if (!portalRouteInBuild(NAMED_APPROVERS_PATH)) return null;
  const target = inRouter
    ? { component: RouterLink, to: NAMED_APPROVERS_PATH }
    : { href: NAMED_APPROVERS_PATH };
  return (
    <Button {...target} variant="outlined" sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
      Named approvers
    </Button>
  );
}
