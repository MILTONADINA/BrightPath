/**
 * The school's group figures under one published definition, in the order they
 * were stored: no ranking, no learner rows. Nothing stored is "Not measured",
 * never zero.
 */
import { useState } from 'react';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AcademicLoading } from '@/pages/academic/versions/AcademicVersionStates';
import { Failure } from '@/pages/record-screens/RecordStates';
import type { Figure, RuleVersion } from './ruleApi';
import { useRulePages } from './useRulePages';

function figureText(figure: Figure): string {
  if (!figure.published)
    return 'Not shown: the group or its evidence does not meet the definition.';
  const value = figure.indicator ?? {};
  if (value.band === 'review') return 'A person should look at this group.';
  if (value.measured !== true) return 'Not measured';
  const marks =
    typeof value.recorded_marks === 'number' ? `, ${value.recorded_marks} marks recorded` : '';
  return `${String(value.sessions)} sessions measured${marks}`;
}

function Figures({
  school,
  definition,
  online,
}: {
  school: string;
  definition: string;
  online: boolean;
}) {
  const figures = useRulePages<Figure>(
    'engagement',
    { organization_id: school, model_rule_id: definition },
    online
  );
  return (
    <>
      {figures.isLoading && <AcademicLoading label="Loading figures" />}
      {figures.isError && <Failure error={figures.error} />}
      {figures.isSuccess && figures.rows.length === 0 && (
        <Typography>Not measured: nothing is stored for this definition.</Typography>
      )}
      <List>
        {figures.rows.map((figure) => (
          <ListItem key={figure.id} disableGutters>
            <ListItemText primary={figure.cohort_key} secondary={figureText(figure)} />
          </ListItem>
        ))}
      </List>
      {figures.hasNextPage && (
        <Button onClick={() => void figures.fetchNextPage()}>More groups</Button>
      )}
    </>
  );
}

export function EngagementFigures({
  school,
  online,
  published,
}: {
  school: string;
  online: boolean;
  published: readonly RuleVersion[];
}) {
  const [definition, setDefinition] = useState('');
  return (
    <Stack component="section" spacing={1} aria-labelledby="engagement-figures">
      <Typography id="engagement-figures" component="h2" variant="h6">
        Group figures
      </Typography>
      <TextField
        select
        label="Published definition"
        value={definition}
        onChange={(e) => setDefinition(e.target.value)}
        helperText={
          published.length === 0 ? 'Not measured: no definition is published.' : undefined
        }
        sx={{ maxWidth: 560 }}
      >
        {published.map((v) => (
          <MenuItem key={v.id} value={v.id}>
            Version {v.version_no}: {String(v.rule.purpose)}
          </MenuItem>
        ))}
      </TextField>
      {definition && (
        <Figures key={definition} school={school} definition={definition} online={online} />
      )}
    </Stack>
  );
}
