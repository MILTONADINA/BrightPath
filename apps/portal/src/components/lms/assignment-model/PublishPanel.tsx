/**
 * Feature 65 / US-65.2 / FR-002: publish a draft and bind its immutable policy version.
 * Publish stays disabled with an inline list of missing inputs; a 422 renders the
 * server's failing-inputs list; a 409 renders the conflict or immutable message. A
 * published assignment is read-only and offers only a reasoned extension or correction.
 */
import { useSingleFlightMutation } from "@/hooks/useSingleFlightMutation";
import { useEffect } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import type { LmsModelAssignment, LmsPolicyVersion } from "@/lib/api/lmsAssignmentModel";
import { useLmsIntent, usePublishLmsAssignment } from "@/hooks/useLmsAssignmentModel";
import { LmsErrorSummary } from "./LmsModelStates";
import { TOUCH_TARGET_SX } from "./LmsModelStates.helpers";
import { missingPolicyInputs, policyBody, type LmsPolicyDraft } from "./policy-inputs";
import { PublishedPolicySummary } from "./PublishedPolicySummary";
import { ExtensionRequestForm } from "./ExtensionRequestForm";

interface Props {
  assignment: LmsModelAssignment;
  policy: LmsPolicyDraft;
  /** The bound policy version, once published. */
  publishedPolicy: LmsPolicyVersion | null;
  onPublished: (assignment: LmsModelAssignment, policy: LmsPolicyVersion) => void;
}

export function PublishPanel({ assignment, policy, publishedPolicy, onPublished }: Props) {
  const publish = usePublishLmsAssignment();
  const send = useSingleFlightMutation(publish.mutate);
  const [intentId, renewIntent] = useLmsIntent();
  const missing = missingPolicyInputs(policy);
  const isPublished = assignment.lifecycle_state === "published";

  // A changed request is a new intent; a retry of the same request keeps the same key.
  const requestKey = JSON.stringify({ v: assignment.assignment_version, p: policyBody(policy) });
  useEffect(() => {
    renewIntent();
  }, [requestKey, renewIntent]);

  if (isPublished) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }} aria-label="Published assignment">
        <Alert severity="info" role="status">
          Published. The terms below are read-only. To change them, request an extension or correction with a reason.
        </Alert>
        {publishedPolicy && <PublishedPolicySummary policy={publishedPolicy} />}
        <ExtensionRequestForm assignment={assignment} current={publishedPolicy} onRecorded={onPublished} />
      </Box>
    );
  }

  const submit = () => {
    if (missing.length > 0) return;
    send(
      {
        id: assignment.id,
        input: { ...policyBody(policy), intent_id: intentId, base_version: assignment.assignment_version },
      },
      {
        onSuccess: (result) => {
          renewIntent();
          onPublished(result.assignment, result.policy);
        },
      },
    );
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography component="h3" variant="subtitle1">
        Publish
      </Typography>
      <LmsErrorSummary error={publish.error ?? null} title="Publication was refused" />
      {missing.length > 0 && (
        <Box id="lms-publish-missing" role="status">
          <Typography variant="body2">Publish is unavailable until these inputs are complete:</Typography>
          <Box component="ul" sx={{ m: 0, pl: 3 }}>
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </Box>
        </Box>
      )}
      <Box>
        <Button
          variant="contained"
          onClick={submit}
          disabled={missing.length > 0 || publish.isPending}
          aria-describedby={missing.length > 0 ? "lms-publish-missing" : undefined}
          sx={TOUCH_TARGET_SX}
        >
          {publish.isPending ? "Publishing..." : "Publish"}
        </Button>
      </Box>
    </Box>
  );
}
