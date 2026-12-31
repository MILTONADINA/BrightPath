/**
 * Feature 93 FR-017 (J201): platform operators draft a subscription policy and
 * a second operator publishes it. The backend is the authority (FR-016); the
 * lists can be refused while a write is still admitted, so each shows its own
 * failure and the form stays.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useStepUp } from "@/components/web-session/useStepUp";
import { DraftForm } from "./DraftForm";
import { PolicyList } from "./PolicyList";
import {
  draftPolicy,
  failureText,
  listDrafts,
  listSchools,
  listVersions,
  publishDraft,
  refusalCode,
  type DraftBody,
} from "./subscriptionPoliciesApi";

const KEY = ["platform", "subscription-policies"] as const;

export default function SubscriptionPoliciesPage() {
  const queryClient = useQueryClient();
  const { requestStepUp } = useStepUp();
  const schools = useQuery({ queryKey: [...KEY, "schools"], queryFn: listSchools, retry: false });

  /** A refused step-up is opened once; the same request is then repeated. */
  const steppedUp = async (run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      if (refusalCode(error) !== "LIFECYCLE.STEP_UP.REQUIRED") throw error;
      if (!(await requestStepUp("PLATFORM_TENANT_LIFECYCLE"))) throw error;
      await run();
    }
  };
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const save = useMutation({
    mutationFn: (body: DraftBody) => steppedUp(() => draftPolicy(body)),
    onSuccess: refresh,
  });
  const publish = useMutation({
    mutationFn: (id: string) => steppedUp(() => publishDraft(id)),
    onSettled: refresh,
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, p: { xs: 2, md: 3 } }}>
      <Box component="header">
        <Typography variant="h4" component="h1">Subscription policies</Typography>
        <Typography color="text.secondary">
          One operator drafts, a second publishes. A published version is never edited; a newer one replaces it.
        </Typography>
      </Box>
      <Box aria-live="polite">
        {save.isSuccess && <Alert severity="success">Draft saved.</Alert>}
        {publish.isSuccess && <Alert severity="success">Policy published.</Alert>}
        {save.isError && <Alert severity="error">{failureText(save.error)}</Alert>}
        {publish.isError && (
          <Alert severity="error">
            {failureText(publish.error)} The person who drafted a policy cannot publish it.
          </Alert>
        )}
        {schools.isError && (
          <Alert severity="warning">The school list could not be loaded: {failureText(schools.error)}</Alert>
        )}
      </Box>
      <DraftForm schools={schools.data ?? []} busy={save.isPending} onSave={(body) => save.mutateAsync(body)} />
      <PolicyList title="Drafts" emptyText="No drafts yet." queryKey={[...KEY, "drafts"]} load={listDrafts}
        schools={schools.data ?? []} onPublish={(id) => publish.mutate(id)} busy={publish.isPending} />
      <PolicyList title="Published versions" emptyText="No published version yet." queryKey={[...KEY, "versions"]}
        load={listVersions} schools={schools.data ?? []} />
    </Box>
  );
}
