/**
 * Custom role composer scope (FEATURE-30 FR-007, FR-008). Lists only the
 * operations the server says the actor may delegate at this school, shows the
 * exact scope in plain words, and shows denials as first-class rows. Custom
 * roles are post-V1: when the server reports the operation disabled, the page
 * says so instead of offering anything.
 */
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { backendApi } from "@/lib/api/backendApi";
import { useAuth } from "@/contexts/AuthContext";
import { type ComposerOptions, errorCode, OPERATION_DISABLED, operationLabel } from "./accessCapabilities";

export interface CompositionDraft {
  name: string;
  operations: string[];
  forbiddenPurposes: string[];
}

/** Drops anything the server did not offer, so a stale draft can never submit it. */
export function delegableOnly(draft: CompositionDraft, offered: readonly string[]): CompositionDraft {
  return { ...draft, operations: draft.operations.filter((o) => offered.includes(o)) };
}

export function RoleCompositionScopeView({
  options,
  onSubmit,
  submitting,
}: {
  options: ComposerOptions;
  onSubmit: (draft: CompositionDraft) => void;
  submitting?: boolean;
}) {
  const [draft, setDraft] = useState<CompositionDraft>({ name: "", operations: [], forbiddenPurposes: [] });
  const [forbidden, setForbidden] = useState("");
  const toggle = (op: string) =>
    setDraft((d) => ({
      ...d,
      operations: d.operations.includes(op) ? d.operations.filter((o) => o !== op) : [...d.operations, op],
    }));
  const ready = draft.name.trim().length > 0 && draft.operations.length > 0;
  return (
    <Stack spacing={2}>
      <Typography variant="body1">
        Scope: this school only ({options.organization_id}). Nothing here applies to other schools.
      </Typography>
      <TextField
        label="Role name"
        value={draft.name}
        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
        inputProps={{ maxLength: 100 }}
      />
      {options.operations.length === 0 ? (
        <Alert severity="info">You have no access you are allowed to delegate here.</Alert>
      ) : (
        <FormGroup aria-label="Operations you may delegate">
          {options.operations.map((op) => (
            <FormControlLabel
              key={op}
              control={<Checkbox checked={draft.operations.includes(op)} onChange={() => toggle(op)} />}
              label={`${operationLabel(op)} (${op})`}
            />
          ))}
        </FormGroup>
      )}
      <TextField
        label="Forbidden purposes (comma separated)"
        helperText="A forbidden purpose stays forbidden however this role is combined with others."
        value={forbidden}
        onChange={(e) => {
          setForbidden(e.target.value);
          setDraft((d) => ({
            ...d,
            forbiddenPurposes: e.target.value.split(",").map((p) => p.trim()).filter(Boolean),
          }));
        }}
      />
      {draft.forbiddenPurposes.length > 0 && (
        <Box role="list" aria-label="Denials">
          {draft.forbiddenPurposes.map((p) => (
            <Typography role="listitem" key={p} variant="body2">Denied purpose: {p}</Typography>
          ))}
        </Box>
      )}
      <Box>
        <Button
          variant="contained"
          disabled={!ready || submitting}
          onClick={() => onSubmit(delegableOnly(draft, options.operations))}
        >
          Save role
        </Button>
      </Box>
    </Stack>
  );
}

export default function RoleCompositionScope() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const { data, isLoading, error } = useQuery({
    queryKey: ["access-composer-options", organizationId],
    enabled: Boolean(organizationId),
    retry: false,
    queryFn: async () =>
      (await backendApi.get<ComposerOptions>("/access/custom-roles/options", {
        params: { organization_id: organizationId },
      })).data,
  });
  const save = useMutation({
    mutationFn: (draft: CompositionDraft) =>
      backendApi.post("/access/custom-roles", {
        intent_id: crypto.randomUUID(),
        organization_id: organizationId,
        name: draft.name.trim(),
        components: [{ operations: draft.operations, purposes: [], forbidden_purposes: draft.forbiddenPurposes }],
      }),
  });
  if (isLoading) return <Skeleton variant="rectangular" height={200} aria-label="Loading" />;
  if (errorCode(error) === OPERATION_DISABLED) {
    return <Alert severity="info">Custom roles are not available yet.</Alert>;
  }
  if (error || !data) return <Alert severity="error">The role composer is not available to you.</Alert>;
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 2 }}>Compose a custom role</Typography>
      {save.isSuccess && <Alert severity="success" sx={{ mb: 2 }}>Role saved.</Alert>}
      {save.isError && <Alert severity="error" sx={{ mb: 2 }}>The role was not saved.</Alert>}
      <RoleCompositionScopeView options={data} onSubmit={(d) => save.mutate(d)} submitting={save.isPending} />
    </Box>
  );
}
