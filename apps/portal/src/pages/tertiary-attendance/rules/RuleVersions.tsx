/**
 * Drafts and published versions. Publish is offered only for the draft the
 * server says this person may publish: the newest one, written by someone else.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AcademicEmpty, AcademicLoading } from '@/pages/academic/versions/AcademicVersionStates';
import { Failure } from '@/pages/record-screens/RecordStates';
import { writeRules, type RuleVersion } from './ruleApi';
import { useRuleAction } from './useRuleAction';
import type { useRulePages } from './useRulePages';

const STATUS = { DRAFT: 'Draft', APPROVED: 'Published', RETIRED: 'Retired' };

const period = (v: RuleVersion) => {
  if (!v.effective_from) return 'Not yet in force';
  const from = new Date(v.effective_from).toLocaleDateString();
  return v.effective_to
    ? `${from} to ${new Date(v.effective_to).toLocaleDateString()}`
    : `In force from ${from}`;
};

export function RuleVersions({
  school,
  online,
  versions,
  describe,
}: {
  school: string;
  online: boolean;
  versions: ReturnType<typeof useRulePages<RuleVersion>>;
  describe: (rule: Record<string, unknown>) => string;
}) {
  const [reason, setReason] = useState('');
  const publish = useRuleAction<{
    draftId: string;
    organization_id: string;
    version_no: number;
    reason: string;
  }>(
    ({ draftId, ...body }, intentId) => writeRules('publish', body, intentId, draftId),
    () => setReason('')
  );
  const publishable = versions.rows.some((v) => v.can_publish);

  return (
    <Stack component="section" spacing={1} aria-labelledby="rule-versions">
      <Typography id="rule-versions" component="h2" variant="h6">
        Drafts and published versions
      </Typography>
      {versions.isLoading && <AcademicLoading label="Loading versions" />}
      {versions.isError && <Failure error={versions.error} />}
      {versions.isSuccess && versions.rows.length === 0 && (
        <AcademicEmpty>Nothing has been drafted yet.</AcademicEmpty>
      )}
      {publish.isError && <Failure error={publish.error} />}
      {publishable && (
        <TextField
          label="Reason for publishing"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          sx={{ maxWidth: 560 }}
        />
      )}
      <List>
        {versions.rows.map((v) => (
          <ListItem key={v.id} disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
            <ListItemText
              primary={`Version ${v.version_no}: ${STATUS[v.status]}`}
              secondary={`${describe(v.rule)} ${period(v)}.`}
            />
            {v.can_publish && (
              <Button
                disabled={!online || !reason.trim() || publish.isPending}
                onClick={() =>
                  publish.send({
                    draftId: v.id,
                    organization_id: school,
                    version_no: v.version_no,
                    reason: reason.trim(),
                  })
                }
              >
                Publish version {v.version_no}
              </Button>
            )}
          </ListItem>
        ))}
      </List>
      {versions.hasNextPage && (
        <Button onClick={() => void versions.fetchNextPage()}>More versions</Button>
      )}
    </Stack>
  );
}
