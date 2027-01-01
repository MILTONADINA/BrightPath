/**
 * J149: engagement definitions. One school-named approver drafts, another
 * publishes; the figures below are the school's own and rank nobody.
 */
import Stack from '@mui/material/Stack';
import { EngagementFigures } from './EngagementFigures';
import { EngagementRuleForm } from './EngagementRuleForm';
import type { RuleVersion } from './ruleApi';
import { RuleSchoolPage } from './RuleSchoolPage';
import { RuleVersions } from './RuleVersions';
import { useRulePages } from './useRulePages';

const describe = (rule: Record<string, unknown>) =>
  `${String(rule.purpose)}. ${String(rule.interpretation)}. Groups of at least ${String(rule.minimum_cohort)}.`;

function Definitions({ school, online }: { school: string; online: boolean }) {
  const versions = useRulePages<RuleVersion>(
    'versions',
    { organization_id: school, kind: 'ENGAGEMENT_MODEL' },
    online
  );
  return (
    <Stack spacing={3}>
      <RuleVersions school={school} online={online} versions={versions} describe={describe} />
      <EngagementFigures
        school={school}
        online={online}
        published={versions.rows.filter((v) => v.status === 'APPROVED')}
      />
      <EngagementRuleForm school={school} online={online} />
    </Stack>
  );
}

export default function EngagementDefinitionsPage() {
  return (
    <RuleSchoolPage title="Engagement definitions">
      {(school, online) => <Definitions school={school} online={online} />}
    </RuleSchoolPage>
  );
}
