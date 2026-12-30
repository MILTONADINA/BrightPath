/**
 * US-87.2: exam periods with Draft/Published badges, window boundaries in
 * school local time with the period's own inclusive/exclusive wording, the
 * supersession history and publish / cancel / supersede (correct) actions.
 * The backend evaluates every window and transition; this view only shows them.
 */
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
  groupPeriodLineages,
  useCancelExamPeriod,
  useExamClock,
  usePublishExamPeriod,
  useSupersedeExamPeriod,
  useTertiaryExamPeriods,
} from "@/lib/api/tertiary-exams-core";
import type { TertiaryExamPeriod } from "@/lib/api/tertiary-exams-core";
import { ExamsNavTabs } from "./ExamsNavTabs";
import { ExamMutationResult, ExamOnlineOnlyNotice, ExamQueryState } from "./ExamStates";
import { SupersedePeriodDialog } from "./SupersedePeriodDialog";
import { PeriodCard } from "./PeriodCard";

type ConfirmAction = { kind: "publish" | "cancel"; period: TertiaryExamPeriod };

export default function ExamPeriodsPage() {
  const periods = useTertiaryExamPeriods();
  const clock = useExamClock();
  const publish = usePublishExamPeriod();
  const cancel = useCancelExamPeriod();
  const supersede = useSupersedeExamPeriod();
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null);
  const [superseding, setSuperseding] = useState<TertiaryExamPeriod | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const timeZone = clock.data?.clock_timezone ?? null;
  const lineages = groupPeriodLineages(periods.data ?? []);
  const lastError = publish.error ?? cancel.error ?? supersede.error;

  const startConfirm = (kind: "publish" | "cancel", period: TertiaryExamPeriod) => {
    (kind === "publish" ? publish : cancel).newAction();
    publish.reset();
    cancel.reset();
    setSuccess(null);
    setConfirm({ kind, period });
  };

  const runConfirm = () => {
    if (!confirm) return;
    const mutation = confirm.kind === "publish" ? publish : cancel;
    mutation.mutate(confirm.period.id, {
      onSuccess: () => {
        setSuccess(
          confirm.kind === "publish"
            ? `${confirm.period.name} is published. Its window now applies.`
            : `${confirm.period.name} is cancelled. Registrations can no longer use it.`,
        );
        setConfirm(null);
      },
    });
  };

  const startSupersede = (period: TertiaryExamPeriod) => {
    supersede.newAction();
    supersede.reset();
    setSuccess(null);
    setSuperseding(period);
  };

  const confirmPending = confirm?.kind === "publish" ? publish.isPending : cancel.isPending;
  const confirmError = confirm?.kind === "publish" ? publish.error : cancel.error;

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Exam periods
      </Typography>
      <ExamsNavTabs title="Periods" />
      <ExamOnlineOnlyNotice />
      {!clock.isLoading && !timeZone ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          The school timezone could not be loaded, so times are shown in UTC.
        </Alert>
      ) : null}
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        A draft period is not active. Only publishing, cancelling or a new published version changes when
        learners can register. Times are shown in the school timezone{timeZone ? ` (${timeZone})` : ""}.
      </Typography>
      <ExamMutationResult error={confirm || superseding ? null : lastError} success={success} />
      <ExamQueryState
        isLoading={periods.isLoading}
        error={periods.error}
        onRetry={() => { void periods.refetch(); }}
        isEmpty={lineages.length === 0}
        emptyMessage="No exam periods yet"
      >
        <Stack component="ul" spacing={2} sx={{ listStyle: "none", p: 0, m: 0 }} aria-label="Exam periods">
          {lineages.map((lineage) => (
            <PeriodCard
              key={lineage.key}
              lineage={lineage}
              timeZone={timeZone}
              onPublish={(period) => startConfirm("publish", period)}
              onCancel={(period) => startConfirm("cancel", period)}
              onSupersede={startSupersede}
            />
          ))}
        </Stack>
      </ExamQueryState>

      <Dialog open={confirm !== null} onClose={() => setConfirm(null)} fullWidth maxWidth="sm">
        <DialogTitle>{confirm?.kind === "publish" ? "Publish this period?" : "Cancel this period?"}</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            {confirm?.kind === "publish"
              ? `Publishing ${confirm.period.name} opens its registration window exactly as shown. The published version cannot be edited; later changes need a new version.`
              : `Cancelling ${confirm?.period.name ?? ""} stops all registration in this period. This cannot be undone.`}
          </Typography>
          <ExamMutationResult error={confirmError} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)} sx={{ minHeight: 48 }}>
            Keep as is
          </Button>
          <Button
            variant="contained"
            color={confirm?.kind === "cancel" ? "error" : "primary"}
            onClick={runConfirm}
            disabled={confirmPending}
            sx={{ minHeight: 48 }}
          >
            {confirm?.kind === "publish" ? "Publish period" : "Cancel period"}
          </Button>
        </DialogActions>
      </Dialog>

      <SupersedePeriodDialog
        period={superseding}
        timeZone={timeZone ?? "UTC"}
        pending={supersede.isPending}
        error={supersede.error}
        onClose={() => setSuperseding(null)}
        onSubmit={(input) =>
          superseding &&
          supersede.mutate(
            { periodId: superseding.id, input },
            {
              onSuccess: () => {
                setSuccess(`A new draft version of ${superseding.name} was created. Publish it to apply it.`);
                setSuperseding(null);
              },
            },
          )
        }
      />
    </Box>
  );
}
