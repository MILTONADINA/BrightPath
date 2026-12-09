/**
 * Feature 95 US-95.2: operator Schedules page (`/platform/job-schedules`).
 * Lists versioned schedule policies with their last run, diffs versions and
 * offers New version, Disable and Roll back to version N. Authority is the
 * backend (PLATFORM_ADMIN bridge for jobs.schedule.*); a 401/403 renders the
 * denied state with no schedule data.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import {
  classifyScheduleError,
  createJobScheduleVersion,
  disableJobSchedule,
  listJobSchedules,
  newIntentId,
  type SchedulePolicy,
  type ScheduleErrorKind,
} from "./jobSchedulesApi";
import { useScheduleText } from "./jobSchedules.strings";
import { copyPolicyFields, knownVersions, recordVersions, type VersionHistory } from "./scheduleVersions";
import { ScheduleTable } from "./ScheduleTable";
import { VersionDiffPanel } from "./VersionDiffPanel";
import { NewVersionDialog, type NewVersionSubmit } from "./NewVersionDialog";
import { DisableConfirmDialog } from "./DisableConfirmDialog";

const JOB_SCHEDULES_QUERY_KEY = ["platform", "job-schedules"] as const;

interface VersionDraft {
  policy: SchedulePolicy;
  /** Version N whose fields are copied (rollback); absent = New version. */
  rollbackTo?: number;
  intentId: string;
}

interface DisableDraft {
  policy: SchedulePolicy;
  intentId: string;
}

export default function JobSchedulesPage() {
  const text = useScheduleText();
  const queryClient = useQueryClient();
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors[cursors.length - 1];
  const [history, setHistory] = useState<VersionHistory>({});
  const [compareKey, setCompareKey] = useState<string | null>(null);
  const [versionDraft, setVersionDraft] = useState<VersionDraft | null>(null);
  const [disableDraft, setDisableDraft] = useState<DisableDraft | null>(null);
  const [actionError, setActionError] = useState<ScheduleErrorKind | null>(null);

  const listQuery = useQuery({
    queryKey: [...JOB_SCHEDULES_QUERY_KEY, after ?? null],
    queryFn: async () => {
      const page = await listJobSchedules(after);
      setHistory((h) => recordVersions(h, page.items));
      return page;
    },
    retry: (count, error) => classifyScheduleError(error) !== "denied" && count < 2,
  });

  const onActionError = (error: unknown) => {
    const kind = classifyScheduleError(error);
    setActionError(kind);
    if (kind === "conflict" || kind === "denied") {
      setVersionDraft(null);
      setDisableDraft(null);
    }
  };

  const onActionSuccess = (created: SchedulePolicy) => {
    setHistory((h) => recordVersions(h, [created]));
    setActionError(null);
    setVersionDraft(null);
    setDisableDraft(null);
    void queryClient.invalidateQueries({ queryKey: JOB_SCHEDULES_QUERY_KEY });
  };

  const createMutation = useMutation({
    mutationFn: ({ draft, value }: { draft: VersionDraft; value: NewVersionSubmit }) =>
      createJobScheduleVersion(draft.policy.policy_key, {
        ...value.fields,
        intent_id: draft.intentId,
        base_version: draft.policy.version,
        reason: value.reason,
      }),
    onSuccess: onActionSuccess,
    onError: onActionError,
  });

  const disableMutation = useMutation({
    mutationFn: ({ draft, reason }: { draft: DisableDraft; reason: string }) =>
      disableJobSchedule(draft.policy.policy_key, {
        intent_id: draft.intentId,
        base_version: draft.policy.version,
        reason,
      }),
    onSuccess: onActionSuccess,
    onError: onActionError,
  });

  const rollbackTargets = useMemo(() => {
    let out: Record<string, number[]> = {};
    for (const key of Object.keys(history)) {
      const versions = knownVersions(history, key);
      const latest = versions[versions.length - 1]?.version ?? 0;
      out = { ...out, [key]: versions.filter((v) => v.version < latest).map((v) => v.version) };
    }
    return out;
  }, [history]);

  const reload = () => {
    setActionError(null);
    void queryClient.invalidateQueries({ queryKey: JOB_SCHEDULES_QUERY_KEY });
  };

  const draftInitial = useMemo(() => {
    if (!versionDraft) return null;
    const source =
      versionDraft.rollbackTo !== undefined
        ? history[versionDraft.policy.policy_key]?.[versionDraft.rollbackTo]
        : versionDraft.policy;
    return source ? copyPolicyFields(source) : null;
  }, [versionDraft, history]);

  if (listQuery.isLoading) {
    return (
      <Box role="status" aria-label={text("loading")} sx={{ display: "flex", justifyContent: "center", paddingBlock: 8 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (listQuery.error) {
    if (classifyScheduleError(listQuery.error) === "denied") {
      return <Alert severity="warning">{text("denied")}</Alert>;
    }
    return (
      <Alert severity="error" action={<Button onClick={() => void listQuery.refetch()}>{text("retry")}</Button>}>
        {text("error")}
      </Alert>
    );
  }

  if (actionError === "denied") {
    return <Alert severity="warning">{text("denied")}</Alert>;
  }

  const items = listQuery.data?.items ?? [];
  const nextCursor = listQuery.data?.next_cursor ?? null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, paddingInline: { xs: 1, md: 2 } }}>
      <Box component="header">
        <Typography variant="h4" component="h1">
          {text("title")}
        </Typography>
        <Typography color="text.secondary">{text("description")}</Typography>
      </Box>

      {actionError === "conflict" && (
        <Alert severity="warning" action={<Button onClick={reload}>{text("reload")}</Button>}>
          {text("conflict")}
        </Alert>
      )}
      {actionError === "invalid_timezone" && <Alert severity="error">{text("invalidTimezone")}</Alert>}
      {actionError === "other" && <Alert severity="error">{text("actionFailed")}</Alert>}

      {items.length === 0 && cursors.length === 0 ? (
        <Typography>{text("empty")}</Typography>
      ) : (
        <ScheduleTable
          items={items}
          text={text}
          rollbackTargets={rollbackTargets}
          onNewVersion={(policy) => setVersionDraft({ policy, intentId: newIntentId() })}
          onDisable={(policy) => setDisableDraft({ policy, intentId: newIntentId() })}
          onRollBack={(policy, version) => setVersionDraft({ policy, rollbackTo: version, intentId: newIntentId() })}
          onCompare={(policy) => setCompareKey(policy.policy_key)}
        />
      )}

      <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
        <Button disabled={cursors.length === 0} onClick={() => setCursors([])}>
          {text("firstPage")}
        </Button>
        <Button disabled={!nextCursor} onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}>
          {text("nextPage")}
        </Button>
      </Box>

      {compareKey && <VersionDiffPanel policyKey={compareKey} versions={knownVersions(history, compareKey)} text={text} />}

      <NewVersionDialog
        open={versionDraft !== null}
        title={
          versionDraft?.rollbackTo !== undefined
            ? text("dialogRollbackTitle", { policy: versionDraft.policy.policy_key, version: versionDraft.rollbackTo })
            : text("dialogNewTitle", { policy: versionDraft?.policy.policy_key ?? "" })
        }
        initial={draftInitial}
        busy={createMutation.isPending}
        text={text}
        onCancel={() => setVersionDraft(null)}
        onSubmit={(value) => versionDraft && createMutation.mutate({ draft: versionDraft, value })}
      />
      <DisableConfirmDialog
        open={disableDraft !== null}
        policyKey={disableDraft?.policy.policy_key ?? ""}
        busy={disableMutation.isPending}
        text={text}
        onCancel={() => setDisableDraft(null)}
        onConfirm={(reason) => disableDraft && disableMutation.mutate({ draft: disableDraft, reason })}
      />
    </Box>
  );
}
