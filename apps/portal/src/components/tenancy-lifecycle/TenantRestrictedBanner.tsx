/**
 * Feature 36 FR-023 (BP-TENANT-RESTRICT-001) — one clear banner for a
 * restricted tenant, pointing at the retained paths (export, support).
 *
 * Shown when the backend answers a dependent operation with the canonical
 * `TENANT.RESTRICTED` code (discriminated by code, never by HTTP status) or
 * when the caller passes a tenant status of restricted/suspended. Copy never
 * says "deleted": restriction keeps the school's data. Presentation only;
 * the backend boundary guard remains authoritative.
 */

import { useEffect, useSyncExternalStore } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { backendApi } from '@/lib/api/backendApi';
import {
  installTenantRestrictionObserver,
  isRestrictedTenantStatus,
  isTenantRestrictedSignalled,
  subscribeTenantRestriction,
  type ResponseInterceptorHost,
} from './tenant-restriction-signal';

export const TENANT_RESTRICTED_BANNER_TEXT =
  'Your school is restricted. You can still export your data and contact support';

/** Retained paths named by FR-023 that the portal already serves. */
export const RETAINED_EXPORT_PATH = '/settings/privacy';
export const RETAINED_SUPPORT_PATH = '/help';

export interface TenantRestrictedBannerProps {
  /** Optional tenant lifecycle status when a caller already knows it. */
  tenantStatus?: string | null;
  /** Client to observe; defaults to the portal backend client. */
  client?: ResponseInterceptorHost;
}

export function TenantRestrictedBanner({ tenantStatus, client }: TenantRestrictedBannerProps) {
  const observed = client ?? (backendApi as unknown as ResponseInterceptorHost);

  useEffect(() => installTenantRestrictionObserver(observed), [observed]);

  const signalled = useSyncExternalStore(
    subscribeTenantRestriction,
    isTenantRestrictedSignalled,
    () => false,
  );

  if (!signalled && !isRestrictedTenantStatus(tenantStatus)) return null;

  return (
    <Alert
      severity="warning"
      icon={<LockOutlinedIcon fontSize="inherit" />}
      role="status"
      aria-live="polite"
      data-testid="tenant-restricted-banner"
      sx={{ mb: 2 }}
    >
      {/* Text plus icon, not colour alone, carries the state (WCAG 1.4.1). */}
      <AlertTitle>School restricted</AlertTitle>
      {TENANT_RESTRICTED_BANNER_TEXT}.
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 1, sm: 2 }}
        component="nav"
        aria-label="Available actions while restricted"
        sx={{ mt: 1 }}
      >
        <Link component={RouterLink} to={RETAINED_EXPORT_PATH} underline="always">
          Export your data
        </Link>
        <Link component={RouterLink} to={RETAINED_SUPPORT_PATH} underline="always">
          Contact support
        </Link>
      </Stack>
    </Alert>
  );
}
