/**
 * Feature 55 US-55.1 - operator receipt list and reconciliation.
 *
 * A receipt is picked from the acting school's paged list. Loading, empty,
 * error, offline (no local queue), denied and provider-degraded are distinct
 * states; reconcile results are announced in a polite live region.
 */
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { identityContextText } from "@/components/identity/identity-context-label";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { authorizedSchoolsOf, currentSchoolOf } from "@/lib/auth/current-school";
import { FailureAlert } from "./FailureAlert";
import { ReceiptFacts } from "./ReceiptFacts";
import { ReceiptPicker } from "./ReceiptPicker";
import { ReconcileReceiptForm } from "./ReconcileReceiptForm";
import {
  FAILURE_COPY,
  classifyCallbackFailure,
  fetchReceipt,
  reconcileReceipt,
  type CallbackFailure,
  type CallbackReceipt,
} from "./provider-callbacks-api";

type View =
  | { kind: "empty" }
  | { kind: "loading"; id: string }
  | { kind: "failed"; failure: CallbackFailure }
  | { kind: "loaded"; receipt: CallbackReceipt };

/** One school's list and receipt; remounted when the school changes. */
function SchoolReceipts({ school, intents }: { school: string; intents: Map<string, string> }) {
  const online = useOnlineStatus();
  const [view, setView] = useState<View>({ kind: "empty" });
  const [submitting, setSubmitting] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [reconcileFailure, setReconcileFailure] =
    useState<CallbackFailure | null>(null);
  const [revision, setRevision] = useState(0);
  const picked = useRef<string | null>(null);

  const open = async (id: string) => {
    picked.current = id;
    setView({ kind: "loading", id });
    setReconcileFailure(null);
    try {
      const receipt = await fetchReceipt(school, id);
      if (picked.current === id) setView({ kind: "loaded", receipt });
    } catch (error) {
      if (picked.current === id)
        setView({ kind: "failed", failure: classifyCallbackFailure(error) });
    }
  };

  const reconcile = async (
    receipt: CallbackReceipt,
    input: Parameters<typeof reconcileReceipt>[2],
  ) => {
    if (!online) {
      setReconcileFailure("offline");
      return;
    }
    setSubmitting(true);
    setReconcileFailure(null);
    setAnnouncement("");
    try {
      await reconcileReceipt(school, receipt.id, input);
      setAnnouncement(
        `Reconciliation recorded for receipt ${receipt.id} as ${input.outcome}.`,
      );
      try {
        const fresh = await fetchReceipt(school, receipt.id);
        if (picked.current === receipt.id) setView({ kind: "loaded", receipt: fresh });
        setRevision((n) => n + 1);
      } catch {
        // The reconcile committed; a failed refresh must not hide that.
      }
    } catch (error) {
      const failure = classifyCallbackFailure(error);
      setReconcileFailure(failure);
      setAnnouncement(`Reconciliation not recorded: ${FAILURE_COPY[failure].title}.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <ReceiptPicker
          key={revision}
          school={school}
          selectedId={view.kind === "loaded" ? view.receipt.id : null}
          disabled={!online || submitting}
          onPick={(id) => void open(id)}
        />
      </Paper>

      {view.kind === "loading" && (
        <Box role="status" aria-busy="true" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          <CircularProgress size={20} />
          <Typography>Loading receipt…</Typography>
        </Box>
      )}
      {view.kind === "failed" && <FailureAlert failure={view.failure} />}
      {view.kind === "loaded" && (
        <Paper variant="outlined" sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
          <ReceiptFacts receipt={view.receipt} />
          {reconcileFailure && <FailureAlert failure={reconcileFailure} />}
          <ReconcileReceiptForm
            key={`${view.receipt.id}:${view.receipt.version}`}
            receipt={view.receipt}
            school={school}
            intents={intents}
            disabled={!online}
            submitting={submitting}
            onSubmit={(input) => void reconcile(view.receipt, input)}
          />
        </Paper>
      )}

      <Box role="status" aria-live="polite" aria-atomic="true" sx={{ minHeight: 24 }}>
        {announcement}
      </Box>
    </>
  );
}

export default function ProviderCallbackReceipts() {
  const online = useOnlineStatus();
  const auth = useAuth();
  const grantSchools = auth.grantSchools ?? [];
  const schools = authorizedSchoolsOf(auth.profile, grantSchools);
  const current = currentSchoolOf(auth.profile, grantSchools);
  const [chosen, setChosen] = useState("");
  const school = schools.includes(chosen) ? chosen : (current ?? "");
  // One intent per school and content, kept across receipt and school changes.
  const intents = useRef(new Map<string, string>());
  const tenantId = auth.getCurrentTenantId() ?? "";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h5" component="h1">
          Provider callback receipts
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Pick a durable provider receipt and record a reconciliation outcome.
          Reconciling never repeats or applies a provider effect.
        </Typography>
      </Box>

      {!online && <FailureAlert failure="offline" />}

      {schools.length > 1 && (
        <TextField
          select
          label="School"
          size="small"
          value={school}
          onChange={(event) => setChosen(event.target.value)}
          sx={{ maxWidth: 420 }}
        >
          {schools.map((id) => (
            <MenuItem key={id} value={id}>
              {identityContextText({ tenant_id: tenantId, organization_id: id })}
            </MenuItem>
          ))}
        </TextField>
      )}

      {school ? (
        <SchoolReceipts key={school} school={school} intents={intents.current} />
      ) : (
        <Typography data-state="no-school" color="text.secondary">
          Choose the school whose receipts you want to review.
        </Typography>
      )}
    </Box>
  );
}
