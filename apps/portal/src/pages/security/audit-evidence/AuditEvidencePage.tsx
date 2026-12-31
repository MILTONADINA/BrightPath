import { useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { AuditAccessGrantsTab } from './AuditAccessGrantsTab';
import { AuditExportWizard } from './AuditExportWizard';
import { AuditSearchTab } from './AuditSearchTab';
import { AuditOfflineBanner } from './AuditStateViews';
import { AuditVerifyTab } from './AuditVerifyTab';

const C = AUDIT_EVIDENCE_COPY;
type TabKey = 'search' | 'exports' | 'verify' | 'grants';

function TabPanel({ value, current, children }: { value: TabKey; current: TabKey; children: ReactNode }) {
  // Panels stay mounted so an in-progress wizard survives a tab switch; none
  // of Exports, Verify or Access grants calls the backend until the user acts.
  return (
    <Box
      role="tabpanel"
      id={`audit-tabpanel-${value}`}
      aria-labelledby={`audit-tab-${value}`}
      hidden={value !== current}
      sx={{ pt: 3 }}
    >
      {children}
    </Box>
  );
}

/**
 * Feature 78 Audit area (Security, then Audit): Search, Exports, Verify and,
 * for the platform operator only, Access grants. Operator and school
 * administrator only (route capability lists); every call is authorized again
 * by the backend, which also answers the release-disabled code while
 * BP-AUDIT-EXPORT-001 is disabled in FIRST_SCHOOL_PORTAL_V1. Online-only.
 */
export default function AuditEvidencePage() {
  const { hasRole, getCurrentOrganizationId } = useAuth();
  const online = useOnlineStatus();
  const operator = hasRole('platform_admin');
  const schoolId = operator ? undefined : (getCurrentOrganizationId() ?? undefined);
  const [tab, setTab] = useState<TabKey>('search');

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'search', label: C.tabs.search },
    { key: 'exports', label: C.tabs.exports },
    { key: 'verify', label: C.tabs.verify },
    ...(operator ? [{ key: 'grants' as const, label: C.tabs.grants }] : []),
  ];

  return (
    <Stack spacing={2} sx={{ maxWidth: 'lg', mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          {C.title}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>{C.subtitle}</Typography>
      </Box>

      {online ? null : <AuditOfflineBanner />}

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={tab}
          onChange={(_event, next: TabKey) => setTab(next)}
          aria-label={C.tabsLabel}
          variant="scrollable"
          allowScrollButtonsMobile
        >
          {tabs.map(({ key, label }) => (
            <Tab
              key={key}
              value={key}
              label={label}
              id={`audit-tab-${key}`}
              aria-controls={`audit-tabpanel-${key}`}
            />
          ))}
        </Tabs>
      </Box>

      <TabPanel value="search" current={tab}>
        <AuditSearchTab />
      </TabPanel>
      <TabPanel value="exports" current={tab}>
        <AuditExportWizard key={schoolId} online={online} operator={operator} schoolId={schoolId} />
      </TabPanel>
      <TabPanel value="verify" current={tab}>
        <AuditVerifyTab online={online} operator={operator} />
      </TabPanel>
      {operator ? (
        <TabPanel value="grants" current={tab}>
          <AuditAccessGrantsTab online={online} />
        </TabPanel>
      ) : null}
    </Stack>
  );
}
