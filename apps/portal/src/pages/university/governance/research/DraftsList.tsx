import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Stack,
  Typography,
} from '@mui/material';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import { backendApi } from '@/lib/api/backendApi';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import {
  decision,
  EVIDENCE_FIELDS,
  policyPath,
  type PolicyDraft,
  type PolicyScope,
} from './policy-api';

interface Props {
  family: string;
  scope: PolicyScope;
  drafts: PolicyDraft[];
  queryKey: readonly unknown[];
}

const describe = (values: object) =>
  Object.entries(values)
    .map(
      ([name, value]) =>
        `${name.replace(/_/g, ' ')}: ${Array.isArray(value) ? value.join(', ') : String(value)}`
    )
    .join('; ');

/** Drafts chosen from the server list; a second person publishes without typing an id. */
export function DraftsList({ family, scope, drafts, queryKey }: Props) {
  const [chosen, setChosen] = useState<PolicyDraft | null>(null);
  const [done, setDone] = useState(false);
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" component="h2">
        Drafts
      </Typography>
      {done && (
        <Alert severity="success" sx={{ my: 1 }}>
          Publish: saved.
        </Alert>
      )}
      {drafts.length === 0 && <Typography color="text.secondary">No draft yet.</Typography>}
      <Stack spacing={1}>
        {drafts.map((draft) => (
          <Card key={draft.id} variant="outlined">
            <CardContent>
              <Typography variant="subtitle1">
                Version {draft.version}, from {new Date(draft.valid_from).toLocaleString()}
              </Typography>
              <Typography variant="body2">{describe(draft.values)}</Typography>
              <Typography variant="body2">Reason: {draft.reason}</Typography>
              {draft.drafted_by_me && (
                <Typography variant="body2" color="text.secondary">
                  You drafted this. Another person must publish it.
                </Typography>
              )}
            </CardContent>
            {draft.publishable && (
              <CardActions>
                <Button
                  sx={{ minHeight: 48 }}
                  onClick={() => {
                    setDone(false);
                    setChosen(draft);
                  }}
                >
                  Publish version {draft.version}
                </Button>
              </CardActions>
            )}
          </Card>
        ))}
      </Stack>
      {chosen && (
        <FieldsDialog
          title={`Publish version ${chosen.version}`}
          submitLabel="Publish"
          fields={EVIDENCE_FIELDS}
          invalidate={queryKey}
          onClose={() => setChosen(null)}
          onSubmit={async (values, intentId) => {
            await withStepUp('ROLE_GRANT', () =>
              backendApi.post(`${policyPath(family)}/publications`, {
                ...scope,
                ...decision(values, intentId),
                draft_id: chosen.id,
                expected_head_id: chosen.expected_head_id,
                valid_from: chosen.valid_from,
                valid_to: chosen.valid_to,
              })
            );
            setDone(true);
          }}
        />
      )}
      {drafts.length > 0 && !drafts.some((d) => d.publishable) && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          No listed draft can be published by you now.
        </Typography>
      )}
    </Box>
  );
}

export function LoadFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Box>
      <Typography>Could not load.</Typography>
      <RefusalNotice error={error} />
      <Button sx={{ minHeight: 48 }} onClick={onRetry}>
        Try again
      </Button>
    </Box>
  );
}
