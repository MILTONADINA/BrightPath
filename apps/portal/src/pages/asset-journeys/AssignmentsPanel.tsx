/**
 * US-58.2 assignment and handover. Reserve at the asset's current custody
 * version, hand over with a client-stable handover id (a retry after a lost
 * response replays the same handover), and record revoke / lost / return /
 * reassign transitions. A losing concurrent reservation shows the server's
 * conflict; the portal never allocates a second asset or retries silently.
 */
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { fetchStaffPage, type Staff } from "@/lib/api/staff/crud";
import {
  asjErrorCode, asjErrorMessage, createAsjHandover, fetchAsjAssets, isAsjDisabled, newIntentId,
  reserveAsjAsset, stableIntent, transitionAsjAssignment,
  type AsjAssetOption, type AsjHandover, type AsjReservation, type AsjTransition, type AsjTransitionKind,
} from "@/lib/api/asset-journeys";
import HandoverCard from "./HandoverCard";

interface Props { organizationId: string; online: boolean }
interface Person { id: string; name: string }
interface Entry {
  asset: AsjAssetOption; recipient: Person; reservation: AsjReservation;
  handoverId: string; handover: AsjHandover | null; conflict: string | null; error: string | null;
}

const CONFLICT_CODES = new Set(["ASSET.CUSTODY.STALE", "ASSET.HANDOVER.CONFLICT"]);
const staffName = (s: Staff) =>
  s.profiles?.full_name || [s.users?.first_name, s.users?.last_name].filter(Boolean).join(" ") || s.staff_number;

export const TRANSITION_OUTCOME_COPY: Record<NonNullable<AsjTransition["outcome"]>, string> = {
  APPLIED: "Recorded. The asset's custody was updated.",
  PENDING: "Recorded as pending: the handover is still awaiting acknowledgement. Nothing changed yet.",
  CONFLICT: "This asset changed hands since you loaded it. The attempt was recorded as a conflict; nothing changed.",
};

function usePeople(search: string) {
  return useQuery({
    queryKey: ["asset-journeys", "staff", search],
    queryFn: async () => (await fetchStaffPage({ search, limit: 25 })).data
      .map((s): Person => ({ id: s.user_id, name: staffName(s) })),
  });
}

function PersonPicker({ label, value, onChange }: { label: string; value: Person | null; onChange: (p: Person | null) => void }) {
  const [search, setSearch] = useState("");
  const people = usePeople(search);
  return (
    <Autocomplete
      options={people.data ?? []}
      loading={people.isLoading}
      value={value}
      onChange={(_, v) => onChange(v)}
      onInputChange={(_, v) => setSearch(v)}
      getOptionLabel={(p) => p.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      renderInput={(params) => <TextField {...params} label={label} required />}
    />
  );
}

export default function AssignmentsPanel({ organizationId, online }: Props) {
  const qc = useQueryClient();
  const assets = useQuery({ queryKey: ["asset-journeys", "assets", "available"], queryFn: () => fetchAsjAssets("available") });
  const [asset, setAsset] = useState<AsjAssetOption | null>(null);
  const [recipient, setRecipient] = useState<Person | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const intent = useRef<{ digest: string; id: string } | null>(null);

  const reserve = useMutation({
    mutationFn: () => {
      const input = { organizationId, recipientId: recipient!.id, baseCustodyVersion: asset!.custody_version! };
      intent.current = stableIntent(intent.current, { assetId: asset!.id, ...input });
      return reserveAsjAsset(asset!.id, input, intent.current.id);
    },
    onSuccess: (reservation) => {
      setEntries((prev) => prev.some((e) => e.reservation.id === reservation.id) ? prev : [
        { asset: asset!, recipient: recipient!, reservation, handoverId: newIntentId(), handover: null, conflict: null, error: null },
        ...prev,
      ]);
      setAsset(null);
      setRecipient(null);
    },
    onError: (err) => {
      if (asjErrorCode(err) === "ASSET.CUSTODY.STALE") void qc.invalidateQueries({ queryKey: ["asset-journeys", "assets"] });
    },
  });

  async function handOver(entry: Entry) {
    setBusy(entry.reservation.id);
    const patch = (p: Partial<Entry>) =>
      setEntries((prev) => prev.map((e) => (e.reservation.id === entry.reservation.id ? { ...e, ...p } : e)));
    try {
      const handover = await createAsjHandover({ organizationId, handoverId: entry.handoverId, reservationId: entry.reservation.id });
      patch({ handover, conflict: null, error: null });
    } catch (err) {
      // A lost response keeps the same handover id, so pressing again replays it.
      if (CONFLICT_CODES.has(asjErrorCode(err) ?? "")) patch({ conflict: asjErrorMessage(err), error: null });
      else patch({ error: asjErrorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  const noVersion = asset !== null && !(typeof asset.custody_version === "number" && asset.custody_version >= 1);

  return (
    <Stack spacing={3}>
      <Box component="section" aria-labelledby="asj-reserve-title">
        <Typography id="asj-reserve-title" variant="h6" component="h2" gutterBottom>Assign an asset</Typography>
        {assets.isLoading && <Skeleton variant="rectangular" height={56} aria-label="Loading assets" />}
        {assets.isError && (isAsjDisabled(assets.error)
          ? <Alert severity="info">Asset assignment is not enabled for your school.</Alert>
          : <Alert severity="error" action={<Button color="inherit" onClick={() => { void assets.refetch(); }}>Retry</Button>}>
              Assets could not load. {asjErrorMessage(assets.error)}
            </Alert>)}
        {assets.isSuccess && assets.data.length === 0 && (
          <Alert severity="info">No asset is available for assignment.</Alert>
        )}
        {assets.isSuccess && assets.data.length > 0 && (
          <Stack spacing={2} sx={{ maxWidth: 560 }}>
            <Autocomplete
              options={assets.data}
              value={asset}
              onChange={(_, v) => setAsset(v)}
              getOptionLabel={(a) => (a.serial_number ? `${a.asset_name} (${a.serial_number})` : a.asset_name)}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              renderInput={(params) => <TextField {...params} label="Asset" required />}
            />
            <PersonPicker label="Recipient" value={recipient} onChange={setRecipient} />
            {noVersion && <Alert severity="warning">This asset has no custody version yet, so it cannot be reserved safely.</Alert>}
            {reserve.isError && (
              <Alert severity={isAsjDisabled(reserve.error) ? "info" : "error"} role="alert">{asjErrorMessage(reserve.error)}</Alert>
            )}
            <Button
              variant="contained"
              sx={{ alignSelf: "flex-start", minHeight: 44 }}
              disabled={!asset || !recipient || noVersion || !online || reserve.isPending || isAsjDisabled(reserve.error)}
              onClick={() => reserve.mutate()}
            >
              {reserve.isPending ? "Reserving…" : "Reserve for recipient"}
            </Button>
          </Stack>
        )}
      </Box>
      <Box component="section" aria-labelledby="asj-handovers-title">
        <Typography id="asj-handovers-title" variant="h6" component="h2" gutterBottom>Handovers</Typography>
        {entries.length === 0 && <Typography color="text.secondary">No reservation made in this session.</Typography>}
        {entries.map((e) => (
          <Box key={e.reservation.id}>
          {e.error && <Alert severity="error" role="alert" sx={{ mb: 1 }}>{e.error} Press Hand over again; it reuses the same handover.</Alert>}
          <HandoverCard
            assetName={e.asset.asset_name}
            recipientName={e.recipient.name}
            reservation={e.reservation}
            handover={e.handover}
            conflictMessage={e.conflict}
            busy={busy === e.reservation.id}
            online={online}
            onHandover={() => void handOver(e)}
          />
          </Box>
        ))}
      </Box>
      <TransitionForm organizationId={organizationId} online={online} />
    </Stack>
  );
}

function TransitionForm({ organizationId, online }: Props) {
  const assigned = useQuery({ queryKey: ["asset-journeys", "assets", "assigned"], queryFn: () => fetchAsjAssets("assigned") });
  const [asset, setAsset] = useState<AsjAssetOption | null>(null);
  const [kind, setKind] = useState<AsjTransitionKind>("RETURN");
  const [reason, setReason] = useState("");
  const [toHolder, setToHolder] = useState<Person | null>(null);
  const intent = useRef<{ digest: string; id: string } | null>(null);
  const m = useMutation({
    mutationFn: () => {
      const input = {
        organizationId, kind, baseCustodyVersion: asset!.custody_version!, reason: reason.trim(),
        ...(kind === "REASSIGN" && toHolder ? { toHolderId: toHolder.id } : {}),
      };
      intent.current = stableIntent(intent.current, { assetId: asset!.id, ...input });
      return transitionAsjAssignment(asset!.id, input, intent.current.id);
    },
  });
  const hasVersion = typeof asset?.custody_version === "number" && asset.custody_version >= 1;
  const valid = Boolean(asset && hasVersion && reason.trim() && (kind !== "REASSIGN" || toHolder));

  return (
    <Box component="section" aria-labelledby="asj-transition-title">
      <Typography id="asj-transition-title" variant="h6" component="h2" gutterBottom>Change an assignment</Typography>
      {assigned.isLoading && <Skeleton variant="rectangular" height={56} aria-label="Loading assigned assets" />}
      {assigned.isError && (isAsjDisabled(assigned.error)
        ? <Alert severity="info">Assignment changes are not enabled for your school.</Alert>
        : <Alert severity="error" action={<Button color="inherit" onClick={() => { void assigned.refetch(); }}>Retry</Button>}>
            Assigned assets could not load. {asjErrorMessage(assigned.error)}
          </Alert>)}
      {assigned.isSuccess && assigned.data.length === 0 && <Typography color="text.secondary">No asset is assigned.</Typography>}
      {assigned.isSuccess && assigned.data.length > 0 && (
        <Stack spacing={2} sx={{ maxWidth: 560 }}>
          <Autocomplete
            options={assigned.data}
            value={asset}
            onChange={(_, v) => setAsset(v)}
            getOptionLabel={(a) => a.asset_name}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => <TextField {...params} label="Assigned asset" required />}
          />
          <TextField select label="Change" value={kind} onChange={(e) => setKind(e.target.value as AsjTransitionKind)}>
            <MenuItem value="RETURN">Returned</MenuItem>
            <MenuItem value="REVOKE">Revoke assignment</MenuItem>
            <MenuItem value="LOST">Report lost</MenuItem>
            <MenuItem value="REASSIGN">Reassign to someone else</MenuItem>
          </TextField>
          {kind === "REASSIGN" && <PersonPicker label="New holder" value={toHolder} onChange={setToHolder} />}
          <TextField label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 500 }} />
          {m.isSuccess && (
            <Alert severity={m.data.outcome === "APPLIED" ? "success" : "warning"} role="status">
              {TRANSITION_OUTCOME_COPY[m.data.outcome ?? "APPLIED"]}
            </Alert>
          )}
          {m.isError && <Alert severity={isAsjDisabled(m.error) ? "info" : "error"} role="alert">{asjErrorMessage(m.error)}</Alert>}
          <Button
            variant="outlined"
            sx={{ alignSelf: "flex-start", minHeight: 44 }}
            disabled={!valid || !online || m.isPending || isAsjDisabled(m.error)}
            onClick={() => m.mutate()}
          >
            Record change
          </Button>
        </Stack>
      )}
    </Box>
  );
}
