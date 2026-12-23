import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Tab, Tabs } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { fetchGrants } from './grants-api';
import NamedPermissionsTab from './named-permissions/NamedPermissionsTab';

/**
 * The tabs of the School access page. "Named permissions" is offered only to a
 * holder of a live school administrator grant at this school: the server admits
 * nobody else (a platform operator included).
 */
export function SchoolAccessTabs({
  school,
  access,
  children,
}: {
  school: string;
  access: { issue: boolean; revoke: boolean };
  children: ReactNode;
}) {
  const { profile } = useAuth();
  const [tab, setTab] = useState('roles');
  const own = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () => fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: !!profile?.id,
    staleTime: 0,
    retry: false,
  });
  const appointment = own.data?.data.find(
    (grant) => grant.role === 'school_administrator' && grant.school_id === school && grant.state === 'ACTIVE'
  );
  const tabs = [{ id: 'roles', label: 'School roles' }];
  if (appointment) tabs.push({ id: 'named', label: 'Named permissions' });
  const current = tabs.some((entry) => entry.id === tab) ? tab : 'roles';
  return (
    <>
      {tabs.length > 1 && (
        <Box sx={{ maxWidth: 1000, mx: 'auto', px: { xs: 2, md: 3 } }}>
          <Tabs value={current} onChange={(_event, value: string) => setTab(value)} aria-label="School access sections">
            {tabs.map((entry) => (
              <Tab key={entry.id} value={entry.id} label={entry.label} />
            ))}
          </Tabs>
        </Box>
      )}
      {/* The roles workspace stays mounted: it holds an unconfirmed request. */}
      <Box hidden={current !== 'roles'}>{children}</Box>
      {appointment && current === 'named' && (
        <Box component="section" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, mx: 'auto' }}>
          <NamedPermissionsTab
            school={school}
            appointmentEnd={appointment.effective_to}
            canIssue={access.issue}
            canWithdraw={access.revoke}
          />
        </Box>
      )}
    </>
  );
}
