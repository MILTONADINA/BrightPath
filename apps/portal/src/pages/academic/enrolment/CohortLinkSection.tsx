/**
 * Cohort-to-section links on the Classes and Cohorts screen (feature 96
 * FR-013.b). A learner enrolled into a cohort is on a class roster only through a
 * published link. The projection decides what is shown; the server authorizes
 * every call, and alone knows who the school named to publish.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { linksPath, type SectionLink } from '@/lib/api/cohort-section-links';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { CohortLinkDraftForm } from './CohortLinkDraftForm';
import { EndLinkControl } from './EndLinkControl';
import { ENROLMENT_CREATE_OPERATION, readProblem } from './enrolment-acts.strings';
import { useActingSchool } from './useActingSchool';
import { useEnrolmentWrite } from './useEnrolmentWrite';
import { useSectionLinks } from './useSectionLinks';

function endedRecord(link: SectionLink): string | null {
  if (!link.ended_at) return null;
  const who = link.ended_by_name ?? 'a person with no recorded name';
  return `Ended ${link.ended_at.slice(0, 10)} by ${who}: ${link.end_reason}`;
}

const COHORT_OPERATION = 'BP-ACADEMIC-COHORT-001';
const STATUS = { draft: 'Draft', published: 'Published', superseded: 'No longer in force' } as const;

export function CohortLinkSection({ online, startOpen = false }: { online: boolean; startOpen?: boolean }) {
  const projection = useCapabilityProjection();
  const canDraft = projectionAdmits(projection, ENROLMENT_CREATE_OPERATION);
  const [open, setOpen] = useState(startOpen);
  // A named approver reaches this screen with the cohort capability.
  if (!canDraft && !projectionAdmits(projection, COHORT_OPERATION)) return null;
  // Nothing is read until asked for.
  if (!open) {
    return (
      <Button variant="outlined" onClick={() => setOpen(true)} sx={{ mt: 4, minHeight: 48 }}>
        Class section links
      </Button>
    );
  }
  return <Links online={online} canDraft={canDraft} />;
}

function Links({ online, canDraft }: { online: boolean; canDraft: boolean }) {
  const { organizationId, personId } = useActingSchool();
  const queryClient = useQueryClient();
  const write = useEnrolmentWrite<unknown>();
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const links = useSectionLinks(organizationId, online);
  const rows = links.data?.pages.flatMap((page) => page.data) ?? [];
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['cohort-section-links'] });
  const nameOf = (link: SectionLink) =>
    `${link.cohort_name ?? 'A removed cohort'} to ${link.class_section_name ?? 'a removed section'}`;

  async function publish(link: SectionLink, school: string) {
    setMessage(null);
    const result = await write.send(`${linksPath(school)}/${encodeURIComponent(link.id)}/publication`, {}, true);
    if (!result) return;
    if (result.saved === false) return setMessage({ severity: 'error', text: result.problem });
    setMessage({ severity: 'success', text: `Published ${nameOf(link)}.` });
    refresh();
  }

  async function end(link: SectionLink, school: string, reason: string) {
    setMessage(null);
    const result = await write.send(`${linksPath(school)}/${encodeURIComponent(link.id)}/end`, { reason }, true);
    if (!result) return;
    if (result.saved === false) return setMessage({ severity: 'error', text: result.problem });
    setMessage({ severity: 'success', text: `Ended ${nameOf(link)}. Its learners are no longer on that class roster.` });
    refresh();
  }

  // The enrolment section below says why no single school could be named.
  if (!organizationId) return null;

  return (
    <Stack component="section" spacing={2} aria-labelledby="cohort-links-title" sx={{ mt: 4, maxWidth: 560 }}>
      <Typography id="cohort-links-title" variant="h6" component="h2">
        Class section links
      </Typography>
      <Typography variant="body2">
        Enrolled learners appear on a class roster once their cohort is linked to a section. One person drafts the link
        and a different person, named by the school, publishes it.
      </Typography>
      {links.isLoading && <CircularProgress aria-label="Loading class links" />}
      {links.isError && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button onClick={() => void links.refetch()} sx={{ minHeight: 48 }}>
              Retry
            </Button>
          }
        >
          {readProblem(links.error)}
        </Alert>
      )}
      {links.isSuccess && rows.length === 0 && <Alert severity="info">No class link yet.</Alert>}
      {rows.length > 0 && (
        <List aria-label="Class links">
          {rows.map((link) => (
            <ListItem key={link.id} disableGutters sx={{ flexWrap: 'wrap', gap: 1 }}>
              <ListItemText primary={nameOf(link)} secondary={endedRecord(link) ?? STATUS[link.status]} />
              {link.status === 'draft' && link.drafted_by !== personId && (
                <Button
                  variant="outlined"
                  disabled={!online || write.state === 'busy'}
                  aria-label={`Publish ${nameOf(link)}`}
                  onClick={() => void publish(link, organizationId as string)}
                  sx={{ minHeight: 48 }}
                >
                  Publish
                </Button>
              )}
              {link.status === 'published' && (
                <EndLinkControl
                  name={nameOf(link)}
                  disabled={!online || write.state === 'busy'}
                  onEnd={(reason) => void end(link, organizationId as string, reason)}
                />
              )}
            </ListItem>
          ))}
        </List>
      )}
      {links.hasNextPage && (
        <Button onClick={() => void links.fetchNextPage()} disabled={links.isFetchingNextPage} sx={{ minHeight: 48 }}>
          Show more links
        </Button>
      )}
      {message && (
        <Alert severity={message.severity} role={message.severity === 'error' ? 'alert' : 'status'}>
          {message.text}
        </Alert>
      )}
      {canDraft && organizationId && (
        <CohortLinkDraftForm school={organizationId} online={online} onDrafted={refresh} />
      )}
    </Stack>
  );
}
