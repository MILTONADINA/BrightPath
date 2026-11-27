/**
 * /learners/:learnerId/relationships (US-21.8..US-21.10, FR-007). Thin page:
 * the chosen end date is a school-local calendar date converted to the
 * exclusive end instant in the school timezone. The create form (P3 step 6)
 * is offered unless reading this learner's relationships was denied; the
 * backend still authorizes every create.
 */
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import { useParams } from "react-router-dom";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { toUTC } from "@/lib/timezone-utils";
import { IdentityTenantFormatProvider } from "@/components/identity/identity-format";
import { LearnerRelationshipsPanel } from "@/components/identity/LearnerRelationshipsPanel";
import { RelationshipCreateForm } from "@/components/identity/RelationshipCreateForm";
import { useCreateLearnerRelationship } from "./useCreateLearnerRelationship";
import { useLearnerRelationships } from "./useLearnerRelationships";

export default function LearnerRelationshipsPage() {
  const { learnerId = "" } = useParams<{ learnerId: string }>();
  const online = useOnlineStatus();
  const { locale } = useTenantConfig();
  const relationships = useLearnerRelationships(learnerId, online);
  const create = useCreateLearnerRelationship(learnerId, locale.timezone);

  return (
    <IdentityTenantFormatProvider>
      <Box sx={{ maxWidth: 880, mx: "auto", p: { xs: 1, sm: 3 } }}>
        <Stack spacing={3}>
          <LearnerRelationshipsPanel
            state={relationships.state}
            online={online}
            busy={relationships.busy}
            result={relationships.result}
            hasMore={relationships.hasMore}
            loadingMore={relationships.loadingMore}
            onLoadMore={relationships.loadMore}
            onReload={relationships.reload}
            onNarrow={(relationship, endDate) =>
              relationships.run({
                action: "narrow",
                relationship,
                effectiveTo: toUTC(`${endDate}T00:00:00`, locale.timezone).toISOString(),
              })
            }
            onDispute={(relationship) => relationships.run({ action: "dispute", relationship })}
            onRevoke={(relationship) => relationships.run({ action: "revoke", relationship })}
          />
          {relationships.state.kind !== "denied" ? (
            <RelationshipCreateForm
              online={online}
              submitting={create.submitting}
              result={create.result}
              onSubmit={create.submit}
              onReload={relationships.reload}
            />
          ) : null}
        </Stack>
      </Box>
    </IdentityTenantFormatProvider>
  );
}
