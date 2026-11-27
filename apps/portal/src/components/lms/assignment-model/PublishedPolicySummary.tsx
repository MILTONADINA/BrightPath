/**
 * Feature 65 / US-65.2: a read-only view of one immutable policy version. The score stays
 * the server's decimal string (never parsed to a float); the due time is shown as the
 * school-local value with its time zone and the canonical instant.
 */
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { LmsPolicyVersion } from "@/lib/api/lmsAssignmentModel";
import { LMS_POLICY_RULE_FIELDS } from "./policy-inputs";

export function formatLocalWallClock(local: string): string {
  return local.replace("T", " ");
}

export function PublishedPolicySummary({ policy }: { policy: LmsPolicyVersion }) {
  const rows: Array<[string, string]> = [
    ["Policy version", `${policy.version} (${policy.kind})`],
    ["Maximum score", `${policy.max_score} ${policy.score_unit}`],
    ["Score precision", `${policy.score_precision} decimal places`],
    ["Due (school local)", `${formatLocalWallClock(policy.due_local)} ${policy.tz_name}`],
    ["Due (canonical instant)", policy.due_instant],
    ["Submission format", policy.submission_format],
    ["Attempts allowed", String(policy.attempts_allowed)],
    ...LMS_POLICY_RULE_FIELDS.map((r): [string, string] => [r.label, String(policy[r.key] ?? "")]),
  ];
  if (policy.supersedes_version !== null) {
    rows.push(["Supersedes version", String(policy.supersedes_version)]);
  }
  if (policy.reason) rows.push(["Reason", policy.reason]);

  return (
    <Box component="dl" sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "max-content 1fr" }, columnGap: 2, rowGap: 0.5, m: 0 }}>
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: "contents" }}>
          <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
            {label}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: "anywhere" }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
