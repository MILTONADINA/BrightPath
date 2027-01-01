/** One school's links by name and state, with the three acts the record allows. */
import { useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import {
  RECIPIENT_LINK_PURPOSES,
  changeRecipientLink,
  fetchRecipientLinks,
  type RecipientLink,
  type RecipientLinkAction,
} from '@/lib/api/communication/recipient-links';
import { ChangeLinkDialog } from './ChangeLinkDialog';
import { LifecycleList } from './LifecycleList';
import { useSchoolWrite } from './useSchoolWrite';

const ACTS: Record<RecipientLink['state'], RecipientLinkAction[]> = {
  established: ['dispute', 'narrow', 'revoke'],
  narrowed: ['dispute', 'narrow', 'revoke'],
  disputed: ['narrow', 'revoke'],
  revoked: [],
};
const LABEL: Record<RecipientLinkAction, string> = {
  dispute: 'Dispute',
  narrow: 'Narrow',
  revoke: 'Revoke',
};
const DONE: Record<RecipientLinkAction, string> = {
  dispute: 'Link disputed.',
  narrow: 'Link narrowed.',
  revoke: 'Link revoked.',
};

function describe(link: RecipientLink) {
  const purpose = RECIPIENT_LINK_PURPOSES.find((p) => p.value === link.purpose)?.label;
  const ends = link.effective_to ? `, ends ${new Date(link.effective_to).toLocaleString()}` : '';
  return `${link.guardian_name}, for ${link.learner_name}: ${purpose ?? link.purpose}, ${link.state}${ends}`;
}

export function RecipientLinkList({ organizationId }: { organizationId: string }) {
  const queryKey = ['recipient-links', organizationId];
  const write = useSchoolWrite(queryKey);
  const [acting, setActing] = useState<{ link: RecipientLink; action: RecipientLinkAction } | null>(
    null
  );

  return (
    <Stack spacing={2}>
      {write.message && (
        <Alert severity={write.message.ok ? 'success' : 'error'} role="alert">
          {write.message.text}
        </Alert>
      )}
      <LifecycleList<RecipientLink>
        title="Links"
        empty="No recipient links."
        queryKey={queryKey}
        load={(after) => fetchRecipientLinks(organizationId, after)}
        render={(link) => (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ width: '100%', justifyContent: 'space-between' }}
          >
            <Typography>{describe(link)}</Typography>
            <Stack direction="row" spacing={1}>
              {ACTS[link.state].map((action) => (
                <Button
                  key={action}
                  sx={{ minHeight: 48 }}
                  aria-label={`${LABEL[action]} ${link.guardian_name} for ${link.learner_name}`}
                  onClick={() => setActing({ link, action })}
                >
                  {LABEL[action]}
                </Button>
              ))}
            </Stack>
          </Stack>
        )}
      />
      {acting && (
        <ChangeLinkDialog
          link={acting.link}
          action={acting.action}
          busy={write.busy}
          onCancel={() => setActing(null)}
          onConfirm={(reason, effectiveTo) => {
            const values = {
              organization_id: organizationId,
              base_version: acting.link.version,
              action: acting.action,
              reason,
              ...(acting.action === 'narrow' ? { effective_to: effectiveTo } : {}),
            };
            void write
              .run(
                (intentId) =>
                  changeRecipientLink(acting.link.id, { intent_id: intentId, ...values }),
                DONE[acting.action],
                JSON.stringify([acting.link.id, values])
              )
              .then(() => setActing(null));
          }}
        />
      )}
    </Stack>
  );
}
