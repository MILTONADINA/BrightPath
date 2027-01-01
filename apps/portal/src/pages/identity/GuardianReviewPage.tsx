import { useEffect, useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { IdentityApiError } from '@/lib/api/identity/identity-api';
import { currentSchoolOf } from '@/lib/auth/current-school';
import {
  decideReview,
  readReviews,
  type CaseItem,
  type LinkItem,
  type Page,
} from '@/components/identity/guardian-review-api';
import { CaseCard, LinkCard } from '@/components/identity/GuardianReviewCards';

const messages: Record<string, string> = {
  held: 'Guardian access is on hold.',
  proposed: 'Proposal recorded. Another named reviewer must confirm it.',
  ended: 'Relationship ended.',
  lifted: 'Hold lifted. Access is as it was before.',
  closed: 'Proposal closed.',
};

/** The server's own sentence for a refused lift names what to decide first. */
function conflictMessage(failure: unknown): string | undefined {
  const original = failure instanceof IdentityApiError ? failure.original : undefined;
  if (!(original instanceof Error)) return undefined;
  return 'status' in original && original.status === 409 ? original.message : undefined;
}

function ReviewList({ school }: { school: string }) {
  const [after, setAfter] = useState('');
  const [linksAfter, setLinksAfter] = useState('');
  const [search, setSearch] = useState('');
  const [revision, refresh] = useState(0);
  const [cases, setCases] = useState<Page<CaseItem>>();
  const [links, setLinks] = useState<Page<LinkItem>>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    setError('');
    void Promise.all([
      readReviews<CaseItem>(school, { view: 'cases', ...(after ? { after } : {}) }),
      readReviews<LinkItem>(school, {
        view: 'links',
        ...(linksAfter ? { after: linksAfter } : {}),
        ...(search ? { search } : {}),
      }),
    ])
      .then(([caseData, linkData]) => {
        if (!current) return;
        setCases(caseData);
        setLinks(linkData);
      })
      .catch(() => {
        if (current)
          setError(
            'Reviews unavailable. Check your connection and school. Ask the school to name a guardian reviewer if needed.'
          );
      });
    return () => {
      current = false;
    };
  }, [school, after, linksAfter, search, revision]);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setMessage('');
    try {
      const result = await decideReview(school, body);
      setMessage(messages[result.outcome] ?? 'Recorded.');
      refresh((n) => n + 1);
    } catch (failure) {
      setError(
        conflictMessage(failure) ??
          'Decision not confirmed. Reload to check the current outcome before trying again.'
      );
    } finally {
      setBusy(false);
    }
  }
  const onSend = (body: Record<string, unknown>) => {
    void send(body);
  };

  if (error) {
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => refresh((n) => n + 1)}>Reload</Button>}
      >
        {error}
      </Alert>
    );
  }
  if (!cases || !links) return <Typography role="status">Loading reviews…</Typography>;
  return (
    <Stack spacing={2} aria-busy={busy}>
      {message && <Alert severity="success">{message}</Alert>}
      <Typography variant="h6" component="h2">
        Held and waiting
      </Typography>
      {cases.items.length === 0 && <Typography>Nothing is held or waiting.</Typography>}
      {cases.items.map((item) => (
        <CaseCard key={`${item.case_id}:${item.version}`} item={item} busy={busy} send={onSend} />
      ))}
      {cases.next_cursor && (
        <Button onClick={() => setAfter(cases.next_cursor ?? '')}>Next page</Button>
      )}
      {after && <Button onClick={() => setAfter('')}>First page</Button>}
      <Typography variant="h6" component="h2">
        Guardian links
      </Typography>
      <TextField
        label="Find by learner or guardian name"
        value={search}
        onChange={(e) => {
          setLinksAfter('');
          setSearch(e.target.value);
        }}
        slotProps={{ htmlInput: { maxLength: 80 } }}
      />
      {links.items.length === 0 && <Typography>No guardian links to review.</Typography>}
      {links.items.map((link) => (
        <LinkCard
          key={`${link.learner_id}:${link.party_id}`}
          link={link}
          busy={busy}
          send={onSend}
        />
      ))}
      {links.next_cursor && (
        <Button onClick={() => setLinksAfter(links.next_cursor ?? '')}>More links</Button>
      )}
      {linksAfter && <Button onClick={() => setLinksAfter('')}>First links</Button>}
    </Stack>
  );
}

export default function GuardianReviewPage() {
  const auth = useAuth();
  const school = currentSchoolOf(auth.profile, auth.grantSchools ?? []);
  return (
    <Stack spacing={2} sx={{ p: 3, maxWidth: 760 }}>
      <Typography variant="h4" component="h1">
        Guardian reviews
      </Typography>
      <Typography>
        A hold stops a guardian&apos;s access at once. A second named reviewer lifts it or ends the
        link.
      </Typography>
      {school ? (
        <ReviewList
          key={`${auth.getCurrentTenantId()}:${auth.user?.id}:${school}`}
          school={school}
        />
      ) : (
        <Alert severity="info">Select a school to review guardian relationships.</Alert>
      )}
    </Stack>
  );
}
