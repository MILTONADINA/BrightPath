/** Feature 33 AC-J132-4: draft a work-order type; another appointed person publishes it. */
import { useState } from 'react';
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import {
  useDraftWorkOrderType,
  usePublishWorkOrderType,
  useWorkOrderTypeDrafts,
  type WorkOrderTypeDraft,
} from '@/hooks/useSecurityWorkOrderTypeDrafts';
import {
  securityOpsCode,
  securityOpsSaveFailureText,
  useSecurityOpsIntents,
} from './security-ops-shared';
import { SecurityOpsEmpty, SecurityOpsLoadMore, SecurityOpsRefusal } from './SecurityOpsStates';

const TYPE_CODE = /^[a-z][a-z0-9_]{0,39}$/;

function DraftRow({ draft, current }: { draft: WorkOrderTypeDraft; current: boolean }) {
  const publish = usePublishWorkOrderType();
  const intentFor = useSecurityOpsIntents();
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
      <Typography variant="body2">
        {draft.type_code}, next version {draft.base_version + 1}. Evidence:{' '}
        {draft.required_evidence_kinds.join(', ')}
      </Typography>
      {current ? (
        <Button
          variant="outlined"
          disabled={publish.isPending}
          onClick={() => publish.mutate({ draftId: draft.id, intent_id: intentFor(draft.id) })}
          sx={{ minHeight: 48, mt: 1 }}
        >
          Publish
        </Button>
      ) : (
        <Typography variant="body2" sx={{ mt: 1 }}>
          Replaced by a newer draft or version.
        </Typography>
      )}
      {publish.isError && (
        <Alert severity="error" role="alert" sx={{ mt: 1 }}>
          {securityOpsCode(publish.error) === 'SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED'
            ? 'You drafted this type, so another appointed person must publish it.'
            : securityOpsSaveFailureText(publish.error)}
        </Alert>
      )}
    </Paper>
  );
}

export function SecurityWorkOrderTypeDrafts({
  published,
}: {
  /** The latest published version of each type the screen has read. */
  published: ReadonlyMap<string, number>;
}) {
  const list = useWorkOrderTypeDrafts();
  const save = useDraftWorkOrderType();
  const intentFor = useSecurityOpsIntents();
  const [code, setCode] = useState('');
  const [evidence, setEvidence] = useState('');
  const drafts = list.data?.pages.flatMap((p) => p.data) ?? [];
  const kinds = [
    ...new Set(
      evidence
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    ),
  ];
  const valid = TYPE_CODE.test(code) && kinds.length > 0 && kinds.length <= 30;
  // Newest first: only the first draft of a type, on the version in force, is offered.
  const seen = new Set<string>();
  return (
    <>
      <Typography component="h2" variant="h6" sx={{ mt: 3, mb: 1 }}>
        Drafts
      </Typography>
      {list.error && drafts.length === 0 ? (
        <SecurityOpsRefusal load error={list.error} onRetry={() => void list.refetch()} />
      ) : list.isSuccess && drafts.length === 0 ? (
        <SecurityOpsEmpty text="No drafts yet." />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {drafts.map((draft) => {
            const newest = !seen.has(draft.type_code);
            seen.add(draft.type_code);
            const current = newest && draft.base_version === (published.get(draft.type_code) ?? 0);
            return <DraftRow key={draft.id} draft={draft} current={current} />;
          })}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
      <Typography component="h2" variant="h6" sx={{ mt: 3, mb: 1 }}>
        Draft a version
      </Typography>
      <Stack
        component="form"
        spacing={2}
        aria-label="Draft a work-order type"
        onSubmit={(event) => {
          event.preventDefault();
          const content = {
            type_code: code,
            required_evidence_kinds: kinds,
            expected_version: published.get(code) ?? 0,
          };
          save.mutate(
            { intent_id: intentFor(content), ...content },
            { onSuccess: () => intentFor.forget(content) }
          );
        }}
      >
        <TextField
          required
          label="Type code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          helperText="Lower-case letters, digits and underscores, such as electrical."
        />
        <TextField
          required
          label="Completion evidence"
          value={evidence}
          onChange={(e) => setEvidence(e.target.value)}
          helperText="Separate each kind with a comma."
        />
        <Button
          type="submit"
          variant="contained"
          disabled={!valid || save.isPending}
          sx={{ minHeight: 48 }}
        >
          Save draft
        </Button>
        {save.isSuccess && (
          <Alert severity="success" icon={<CheckCircleOutlineIcon fontSize="inherit" />}>
            Draft saved. It is not in use until another appointed person publishes it.
          </Alert>
        )}
        {save.isError && (
          <Alert severity="error" role="alert">
            {securityOpsSaveFailureText(save.error)}
          </Alert>
        )}
      </Stack>
    </>
  );
}
