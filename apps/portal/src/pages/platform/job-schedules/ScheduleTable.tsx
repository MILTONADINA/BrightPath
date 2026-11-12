import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { SchedulePolicy } from "./jobSchedulesApi";
import type { ScheduleText } from "./jobSchedules.strings";
import { formatInPolicyZone } from "./scheduleVersions";

export interface ScheduleTableProps {
  items: SchedulePolicy[];
  text: ScheduleText;
  /** Older session-known versions per policy key (rollback targets). */
  rollbackTargets: Record<string, number[]>;
  onNewVersion: (policy: SchedulePolicy) => void;
  onDisable: (policy: SchedulePolicy) => void;
  onRollBack: (policy: SchedulePolicy, version: number) => void;
  onCompare: (policy: SchedulePolicy) => void;
}

const cellSx = { textAlign: "start", paddingInline: 1.5 } as const;

function runStatusColor(status: string | null): "default" | "success" | "warning" | "error" {
  if (status === "completed") return "success";
  if (status === "failed" || status === "blocked") return "error";
  if (status === "pending" || status === "processing") return "warning";
  return "default";
}

export function ScheduleTable({
  items,
  text,
  rollbackTargets,
  onNewVersion,
  onDisable,
  onRollBack,
  onCompare,
}: ScheduleTableProps) {
  const headers = [
    text("colPolicy"),
    text("colVersion"),
    text("colTimezone"),
    text("colMisfire"),
    text("colOverlap"),
    text("colMaxWork"),
    text("colEnabled"),
    text("colEffective"),
    text("colLastRun"),
    text("colActions"),
  ];
  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table size="small" aria-label={text("title")}>
        <TableHead>
          <TableRow>
            {headers.map((h) => (
              <TableCell key={h} sx={cellSx} scope="col">
                {h}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((p) => (
            <TableRow key={p.policy_key} data-testid={`schedule-row-${p.policy_key}`}>
              <TableCell sx={cellSx}>{p.policy_key}</TableCell>
              <TableCell sx={cellSx}>{p.version}</TableCell>
              <TableCell sx={cellSx}>{p.timezone}</TableCell>
              <TableCell sx={cellSx}>
                {p.misfire_rule} ({p.misfire_grace_seconds}s)
              </TableCell>
              <TableCell sx={cellSx}>{p.overlap_rule}</TableCell>
              <TableCell sx={cellSx}>{p.max_work}</TableCell>
              <TableCell sx={cellSx}>
                <Chip
                  size="small"
                  label={p.enabled ? text("enabledYes") : text("enabledNo")}
                  color={p.enabled ? "success" : "default"}
                />
              </TableCell>
              <TableCell sx={cellSx}>{formatInPolicyZone(p.effective_at, p.timezone)}</TableCell>
              <TableCell sx={cellSx}>
                {p.last_run_status ? (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, alignItems: "flex-start" }}>
                    <Chip size="small" label={p.last_run_status} color={runStatusColor(p.last_run_status)} />
                    <Box component="span" sx={{ fontSize: "0.75rem" }}>
                      {formatInPolicyZone(p.last_run_at, p.timezone)}
                    </Box>
                  </Box>
                ) : (
                  text("neverRun")
                )}
              </TableCell>
              <TableCell sx={cellSx}>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                  <Button size="small" variant="outlined" onClick={() => onNewVersion(p)}>
                    {text("newVersion")}
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    variant="outlined"
                    disabled={!p.enabled}
                    onClick={() => onDisable(p)}
                  >
                    {text("disable")}
                  </Button>
                  <Button size="small" onClick={() => onCompare(p)}>
                    {text("showDiff")}
                  </Button>
                  {(rollbackTargets[p.policy_key] ?? []).map((v) => (
                    <Button key={v} size="small" onClick={() => onRollBack(p, v)}>
                      {text("rollBack", { version: v })}
                    </Button>
                  ))}
                </Box>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
