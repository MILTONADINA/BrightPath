/**
 * J148: attendance rules of a programme. One school-named approver drafts,
 * another publishes. A recorded decision keeps the version it was made under.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { Failure } from '@/pages/record-screens/RecordStates';
import { AttendanceRuleForm } from './AttendanceRuleForm';
import type { Programme, RuleVersion } from './ruleApi';
import { COUNTED, EXCUSED } from './ruleLabels';
import { RuleSchoolPage } from './RuleSchoolPage';
import { RuleVersions } from './RuleVersions';
import { useRulePages } from './useRulePages';

const label = (pairs: readonly (readonly [string, string])[], value: unknown) =>
  pairs.find(([key]) => key === value)?.[1] ?? 'not stated';

function describe(rule: Record<string, unknown>): string {
  if (rule.requires_attendance === false) return 'Attendance is not required.';
  const statuses = Array.isArray(rule.attended_statuses) ? rule.attended_statuses : [];
  const counted = statuses.map((s) => label(COUNTED, s)).join(', ');
  return `At least ${String(rule.minimum_share_percent)}%. Counts: ${counted}. Excused: ${label(EXCUSED, rule.excused_treatment).toLowerCase()}.`;
}

function ProgrammeRules({
  school,
  programme,
  online,
}: {
  school: string;
  programme: string;
  online: boolean;
}) {
  const versions = useRulePages<RuleVersion>(
    'versions',
    { organization_id: school, kind: 'ELIGIBILITY', programme_id: programme },
    online
  );
  return (
    <>
      <RuleVersions school={school} online={online} versions={versions} describe={describe} />
      <AttendanceRuleForm school={school} programme={programme} online={online} />
    </>
  );
}

function Rules({ school, online }: { school: string; online: boolean }) {
  const programmes = useRulePages<Programme>('programmes', { organization_id: school }, online);
  const [programme, setProgramme] = useState('');
  return (
    <Stack spacing={3}>
      {programmes.isError && <Failure error={programmes.error} />}
      <TextField
        select
        label="Programme"
        value={programme}
        onChange={(e) => setProgramme(e.target.value)}
        helperText={
          programmes.isSuccess && programmes.rows.length === 0
            ? 'No programme is set up yet.'
            : undefined
        }
        sx={{ maxWidth: 560 }}
      >
        {programmes.rows.map((p) => (
          <MenuItem key={p.id} value={p.id}>
            {p.code} · {p.name}
          </MenuItem>
        ))}
      </TextField>
      {programmes.hasNextPage && (
        <Button onClick={() => void programmes.fetchNextPage()}>More programmes</Button>
      )}
      {programme && (
        <ProgrammeRules key={programme} school={school} programme={programme} online={online} />
      )}
    </Stack>
  );
}

export default function AttendanceRulesPage() {
  return (
    <RuleSchoolPage title="Programme attendance rules">
      {(school, online) => <Rules school={school} online={online} />}
    </RuleSchoolPage>
  );
}
