import { useState, type ReactNode } from 'react';
import { Box, Tab, Tabs } from '@mui/material';
import { isNonReleaseBuildMode } from '@/routes/release-profile-routes';
import { ApproversPanel } from './ApproversPanel';

/**
 * The School access screen's tabs. Each tab is one entry here, so a further panel adds one. The approver routes are on
 * no release list (FR-039), so a release build does not show their tab. Without a second tab the screen is unchanged.
 */
export function SchoolAccessTabs({
  school,
  canIssue,
  canRevoke,
  children,
}: {
  school: string;
  canIssue: boolean;
  canRevoke: boolean;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState('access');
  const [opened, setOpened] = useState<readonly string[]>(['access']);
  const panels = [
    ...(canIssue && isNonReleaseBuildMode()
      ? [{ id: 'approvers', label: 'Approvers', content: <ApproversPanel school={school} canWithdraw={canRevoke} /> }]
      : []),
  ];
  if (panels.length === 0) return <>{children}</>;
  const tabs = [{ id: 'access', label: 'Access', content: children }, ...panels];
  return (
    <Box>
      <Box component="nav" aria-label="School access">
        <Tabs
          value={selected}
          aria-label="School access sections"
          onChange={(_event, id: string) => {
            setSelected(id);
            setOpened((seen) => (seen.includes(id) ? seen : [...seen, id]));
          }}
        >
          {tabs.map((tab) => (
            <Tab key={tab.id} value={tab.id} label={tab.label} id={`tab-${tab.id}`} aria-controls={`panel-${tab.id}`} />
          ))}
        </Tabs>
      </Box>
      {/* An opened panel stays mounted, so switching tabs keeps unsent input. */}
      {tabs.map((tab) => (
        <Box
          key={tab.id}
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          hidden={selected !== tab.id}
        >
          {opened.includes(tab.id) && tab.content}
        </Box>
      ))}
    </Box>
  );
}
