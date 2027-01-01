/** Feature 09 (J009): one person drafts an audience, a school-named approver publishes it. */
import { useState } from 'react';
import { Alert, Button, Container, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import {
  AUDIENCE_PURPOSES,
  draftAudience,
  fetchAudiences,
  publishAudience,
  type AudienceVersion,
} from '@/lib/api/communication/school-audiences';
import { AudienceDraftForm } from './AudienceDraftForm';
import { LifecycleList } from './LifecycleList';
import { ReasonDialog } from './ReasonDialog';
import { useSchoolWrite } from './useSchoolWrite';

const describe = (item: AudienceVersion) =>
  `${AUDIENCE_PURPOSES.find((p) => p.value === item.purpose)?.label ?? item.purpose}, version ${item.version} (${item.locale}), ${new Date(item.created_at).toLocaleString()}`;

export default function SchoolAudiencesPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryKey = ['school-audiences', organizationId];
  const draft = useSchoolWrite(queryKey);
  const publish = useSchoolWrite(queryKey);
  const [publishing, setPublishing] = useState<AudienceVersion | null>(null);
  const [replacing, setReplacing] = useState<AudienceVersion | null>(null);

  if (!organizationId)
    return <Alert severity="warning">Your account has no school selected.</Alert>;
  const message = publish.message ?? draft.message;
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Typography variant="h5" component="h1">
          School audiences
        </Typography>
        {message && (
          <Alert severity={message.ok ? 'success' : 'error'} role="alert">
            {message.text}
          </Alert>
        )}
        <AudienceDraftForm
          key={`${organizationId}:${replacing?.id ?? 'new'}`}
          organizationId={organizationId}
          busy={draft.busy}
          onChange={draft.changed}
          replaces={replacing}
          onCancelReplace={() => {
            draft.changed();
            setReplacing(null);
          }}
          onSave={(values) =>
            void draft
              .run(
                (id) => draftAudience(organizationId, values, id),
                'Draft saved. It is not used until published.'
              )
              .then((saved) => {
                if (saved) setReplacing(null);
              })
          }
        />
        <LifecycleList<AudienceVersion>
          key={`drafts:${organizationId}`}
          title="Drafts"
          empty="No drafts."
          queryKey={[...queryKey, 'drafts']}
          load={(after) => fetchAudiences('drafts', organizationId, after)}
          render={(item) => (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ width: '100%', justifyContent: 'space-between' }}
            >
              <Typography>
                {describe(item)}: {item.reason}
              </Typography>
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => {
                  publish.changed();
                  setPublishing(item);
                }}
              >
                Publish
              </Button>
            </Stack>
          )}
        />
        <LifecycleList<AudienceVersion>
          key={`published:${organizationId}`}
          title="Published versions"
          empty="Nothing published."
          queryKey={[...queryKey, 'published']}
          load={(after) => fetchAudiences('published', organizationId, after)}
          render={(item) => (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ width: '100%', justifyContent: 'space-between' }}
            >
              <Typography>
                {describe(item)}
                {item.in_force ? ' — in force' : ' — superseded'}
              </Typography>
              {item.in_force && (
                <Button
                  sx={{ minHeight: 48 }}
                  aria-label={`Replace version ${item.version}`}
                  onClick={() => {
                    draft.changed();
                    setReplacing(item);
                  }}
                >
                  Replace
                </Button>
              )}
            </Stack>
          )}
        />
      </Stack>
      {publishing && (
        <ReasonDialog
          title={`Publish version ${publishing.version}?`}
          confirmLabel="Publish"
          busy={publish.busy}
          onCancel={() => setPublishing(null)}
          onConfirm={(reason) =>
            void publish
              .run(
                (id) => publishAudience(organizationId, publishing.id, reason, id),
                'Audience published.'
              )
              .then(() => setPublishing(null))
          }
        />
      )}
    </Container>
  );
}
