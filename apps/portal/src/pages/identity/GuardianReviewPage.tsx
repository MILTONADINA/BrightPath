import { useEffect, useState } from "react";
import { Alert, Button, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import { useAuth } from "@/contexts/AuthContext";
import { currentSchoolOf } from "@/lib/auth/current-school";
import { backendApi } from "@/lib/api/backendApi";
import { identityCall, newIdentityIntentId } from "@/lib/api/identity/identity-api";

const reasons = {
  age_dispute: "Age dispute",
  custody_dispute: "Custody dispute",
  account_restriction: "Account restriction",
  withdrawal: "Withdrawal",
};
type Reason = keyof typeof reasons;
function isReason(value: string): value is Reason {
  return Object.prototype.hasOwnProperty.call(reasons, value);
}
type Pair = {
  id: string;
  version: number;
  learner: string;
  guardian: string;
  state: string;
  can_confirm: boolean;
  proposal_id?: string;
  reason?: Reason;
  evidence?: string;
};
type Page = { items: Pair[]; next?: string };
const messages = {
  pending: "Proposal recorded. Another named reviewer must confirm it.",
  disputed: "Guardian access is on hold.",
  revoked: "Relationship ended.",
};
type Result = { outcome: keyof typeof messages };

function ReviewCard({
  pair,
  busy,
  send,
}: {
  pair: Pair;
  busy: boolean;
  send: (pair: Pair, reason: Reason, evidence: string) => void;
}) {
  const [choice, setChoice] = useState<Reason>(pair.state === "disputed" ? "withdrawal" : "age_dispute");
  const [notes, setNotes] = useState("");
  const reason = pair.reason ?? choice;
  const evidence = pair.evidence ?? notes.trim();
  if (pair.proposal_id && (!pair.reason || !isReason(pair.reason) || !pair.evidence)) {
    return <Alert severity="error">Incomplete proposal. Reload before reviewing.</Alert>;
  }
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Typography component="h2" variant="h6">
          {pair.learner} — {pair.guardian}
        </Typography>
        <Typography>Guardian relationship: {pair.state}</Typography>
        {pair.proposal_id ? (
          <Typography>
            {reasons[reason]}: {pair.evidence}
          </Typography>
        ) : (
          <>
            <TextField
              select
              label="Reason"
              value={choice}
              onChange={(e) => {
                if (isReason(e.target.value)) setChoice(e.target.value);
              }}
            >
              {Object.entries(reasons)
                .filter(([key]) => pair.state !== "disputed" || key === "withdrawal")
                .map(([key, label]) => (
                  <MenuItem key={key} value={key}>
                    {label}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              label="Evidence and source"
              helperText="Describe the reviewed record without including personal details."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 240 } }}
            />
          </>
        )}
        <Typography>
          {reason === "withdrawal"
            ? "Confirmation ends guardian access immediately."
            : "Confirmation places guardian access on hold."}
        </Typography>
        {pair.proposal_id && !pair.can_confirm ? (
          <Alert severity="info">Waiting for another named reviewer.</Alert>
        ) : (
          <Button
            variant="contained"
            disabled={busy || !evidence}
            onClick={() => {
              send(pair, reason, evidence);
            }}
          >
            {pair.proposal_id ? `Confirm ${reasons[reason]}` : "Submit for review"}
          </Button>
        )}
      </Stack>
    </Paper>
  );
}

function ReviewList({ school }: { school: string }) {
  const path = `/identity/schools/${encodeURIComponent(school)}/guardian-reviews`;
  const [after, setAfter] = useState("");
  const [revision, refresh] = useState(0);
  const [page, setPage] = useState<Page>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    setPage(undefined);
    setError("");
    void identityCall((headers) => backendApi.get<Page>(path, { headers, params: after ? { after } : {} }))
      .then((data) => {
        if (current) setPage(data);
      })
      .catch(() => {
        if (current)
          setError(
            "Reviews unavailable. Check your connection and school. Ask the school to invite and name a guardian reviewer if needed."
          );
      });
    return () => {
      current = false;
    };
  }, [path, after, revision]);

  async function send(pair: Pair, reason: Reason, evidence: string) {
    setBusy(true);
    setMessage("");
    const intent_id = newIdentityIntentId();
    const body = {
      relationship_id: pair.id,
      expected_version: pair.version,
      intent_id,
      reason,
      evidence,
      ...(pair.proposal_id ? { proposal_id: pair.proposal_id } : {}),
    };
    try {
      const result = await identityCall(
        (headers) => backendApi.post<Result>(path, body, { headers }),
        intent_id
      );
      setMessage(messages[result.outcome]);
      refresh((n) => n + 1);
    } catch {
      setPage(undefined);
      setError(
        "Decision not confirmed. Reload to check the current outcome and your authority before trying again."
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={2} aria-busy={busy}>
      {message && <Alert severity="success">{message}</Alert>}
      {error ? (
        <Alert severity="error" action={<Button onClick={() => refresh((n) => n + 1)}>Reload</Button>}>
          {error}
        </Alert>
      ) : !page ? (
        <Typography role="status">Loading reviews…</Typography>
      ) : (
        page.items.length === 0 && <Typography role="status">No current guardian relationships.</Typography>
      )}
      {page?.items.map((pair) => (
        <ReviewCard
          key={`${pair.id}:${pair.version}`}
          pair={pair}
          busy={busy}
          send={(item, reason, evidence) => {
            void send(item, reason, evidence);
          }}
        />
      ))}
      {page?.next && (
        <Button disabled={busy} onClick={() => setAfter(page.next ?? "")}>
          Next page
        </Button>
      )}
      {after && (
        <Button disabled={busy} onClick={() => setAfter("")}>
          First page
        </Button>
      )}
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
        Adult conversion is unavailable until jurisdiction and notice rules are approved.
      </Typography>
      {school ? (
        <ReviewList key={`${auth.getCurrentTenantId()}:${auth.user?.id}:${school}`} school={school} />
      ) : (
        <Alert severity="info">Select a school to review guardian relationships.</Alert>
      )}
    </Stack>
  );
}
