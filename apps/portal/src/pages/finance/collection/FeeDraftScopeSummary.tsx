/**
 * Scope summary of one fee-policy draft: school, period, cohort, currency and
 * due rule, plus every server-reported ambiguity that blocks publication.
 * A missing scope value is shown as "Not set", never filled with a default.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { FeeDraftSummary } from './collection-types';
import { MoneyText } from './CollectionStates';

const FIELDS: { key: keyof FeeDraftSummary['scope']; label: string }[] = [
  { key: 'school_name', label: 'School' },
  { key: 'period', label: 'Period' },
  { key: 'cohort', label: 'Learner group' },
  { key: 'currency', label: 'Currency' },
  { key: 'due_rule', label: 'Due rule' },
];

export function FeeDraftScopeSummary({ draft }: { draft: FeeDraftSummary }) {
  return (
    <Box component="section" aria-labelledby={`draft-scope-${draft.id}`} sx={{ mb: 2 }}>
      <Typography id={`draft-scope-${draft.id}`} variant="h6" component="h3">
        Draft scope (version {draft.version})
      </Typography>
      <Box
        component="dl"
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'max-content 1fr' }, columnGap: 2, rowGap: 0.5, m: 0 }}
      >
        {FIELDS.map(({ key, label }) => (
          <Box key={key} sx={{ display: 'contents' }}>
            <Typography component="dt" sx={{ fontWeight: 600 }}>{label}</Typography>
            <Typography component="dd" sx={{ m: 0 }}>
              {draft.scope[key] ?? 'Not set'}
            </Typography>
          </Box>
        ))}
        <Typography component="dt" sx={{ fontWeight: 600 }}>Amount</Typography>
        <Box component="dd" sx={{ m: 0 }}>
          <MoneyText money={draft.amount} />
        </Box>
      </Box>
      {draft.ambiguities.length > 0 && (
        <Alert severity="warning" role="status" sx={{ mt: 2 }}>
          This draft cannot be published until these are fixed:
          <Box component="ul" sx={{ m: 0, pl: 3 }}>
            {draft.ambiguities.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </Box>
        </Alert>
      )}
    </Box>
  );
}
