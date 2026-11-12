/**
 * One exam period lineage (US-87.2): the current version with its window
 * wording and actions, plus the earlier versions it superseded.
 */
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { formatSchoolTime, periodActions, periodWindowText } from "@/lib/api/tertiary-exams-core";
import type { PeriodLineage, TertiaryExamPeriod } from "@/lib/api/tertiary-exams-core";
import { PeriodStatusBadge } from "./ExamBadges";

function WindowLines({ period, timeZone }: { period: TertiaryExamPeriod; timeZone: string | null }) {
  const text = periodWindowText(period, timeZone);
  if (!text) {
    return (
      <Typography variant="body2" color="text.secondary">
        No registration window set. This period cannot be published until it has one.
      </Typography>
    );
  }
  return (
    <Box>
      <Typography variant="body2">{text.opens}</Typography>
      <Typography variant="body2">{text.closes}</Typography>
    </Box>
  );
}

export function PeriodCard({
  lineage,
  timeZone,
  onPublish,
  onCancel,
  onSupersede,
}: {
  lineage: PeriodLineage;
  timeZone: string | null;
  onPublish: (period: TertiaryExamPeriod) => void;
  onCancel: (period: TertiaryExamPeriod) => void;
  onSupersede: (period: TertiaryExamPeriod) => void;
}) {
  const { current, history } = lineage;
  const actions = periodActions(current.status);
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2 }} data-testid={`exam-period-${current.id}`}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between" }}>
        <Box>
          <Typography variant="h6" component="h2">
            {current.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Version {current.version}
            {current.published_at ? ` - published ${formatSchoolTime(current.published_at, timeZone)}` : ""}
          </Typography>
        </Box>
        <Box>
          <PeriodStatusBadge status={current.status} />
        </Box>
      </Stack>
      <Box sx={{ mt: 1 }}>
        <WindowLines period={current} timeZone={timeZone} />
      </Box>
      <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap", gap: 1 }}>
        {actions.publish ? (
          <Button variant="contained" onClick={() => onPublish(current)} sx={{ minHeight: 48 }}>
            Publish
          </Button>
        ) : null}
        {actions.supersede ? (
          <Button variant="outlined" onClick={() => onSupersede(current)} sx={{ minHeight: 48 }}>
            Correct or supersede
          </Button>
        ) : null}
        {actions.cancel ? (
          <Button variant="text" color="error" onClick={() => onCancel(current)} sx={{ minHeight: 48 }}>
            Cancel period
          </Button>
        ) : null}
      </Stack>
      {history.length > 0 ? (
        <Accordion disableGutters variant="outlined" sx={{ mt: 2 }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls={`history-${lineage.key}`}>
            <Typography variant="body2">Earlier versions ({history.length})</Typography>
          </AccordionSummary>
          <AccordionDetails id={`history-${lineage.key}`}>
            <Stack component="ol" spacing={2} sx={{ pl: 2, m: 0 }}>
              {history.map((version) => (
                <Box component="li" key={version.id}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Typography variant="subtitle2">Version {version.version}</Typography>
                    <PeriodStatusBadge status={version.status} />
                  </Stack>
                  {version.superseded_at ? (
                    <Typography variant="caption" color="text.secondary">
                      Superseded {formatSchoolTime(version.superseded_at, timeZone)}
                    </Typography>
                  ) : null}
                  <WindowLines period={version} timeZone={timeZone} />
                </Box>
              ))}
            </Stack>
          </AccordionDetails>
        </Accordion>
      ) : null}
    </Paper>
  );
}
