import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { SchedulePolicy } from "./jobSchedulesApi";
import type { ScheduleText } from "./jobSchedules.strings";
import { diffVersions } from "./scheduleVersions";

export interface VersionDiffPanelProps {
  policyKey: string;
  /** Session-known versions of the policy, ascending. */
  versions: SchedulePolicy[];
  text: ScheduleText;
}

const cellSx = { textAlign: "start", paddingInline: 1.5 } as const;

export function VersionDiffPanel({ policyKey, versions, text }: VersionDiffPanelProps) {
  const latest = versions[versions.length - 1]?.version ?? 0;
  const previous = versions[versions.length - 2]?.version ?? latest;
  const [fromVersion, setFromVersion] = useState(previous);
  const [toVersion, setToVersion] = useState(latest);

  useEffect(() => {
    setFromVersion(previous);
    setToVersion(latest);
  }, [policyKey, previous, latest]);

  const from = versions.find((v) => v.version === fromVersion);
  const to = versions.find((v) => v.version === toVersion);
  const rows = from && to ? diffVersions(from, to) : [];

  return (
    <Paper
      variant="outlined"
      sx={{ paddingBlock: 2, paddingInline: 2, display: "flex", flexDirection: "column", gap: 2 }}
      aria-label={text("diffTitle")}
      component="section"
    >
      <Typography variant="h6" component="h2">
        {text("diffTitle")}: {policyKey}
      </Typography>
      {versions.length < 2 ? (
        <Typography>{text("diffNeedsTwo")}</Typography>
      ) : (
        <>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
            {[
              { label: text("diffFrom"), value: fromVersion, set: setFromVersion },
              { label: text("diffTo"), value: toVersion, set: setToVersion },
            ].map((sel) => (
              <TextField
                key={sel.label}
                select
                size="small"
                label={sel.label}
                value={sel.value}
                onChange={(e) => sel.set(Number(e.target.value))}
                sx={{ minInlineSize: 140 }}
              >
                {versions.map((v) => (
                  <MenuItem key={v.version} value={v.version}>
                    {v.version}
                  </MenuItem>
                ))}
              </TextField>
            ))}
          </Box>
          {rows.length === 0 ? (
            <Typography>{text("diffNone")}</Typography>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={cellSx} scope="col">{text("diffField")}</TableCell>
                  <TableCell sx={cellSx} scope="col">{`${text("diffFrom")} ${fromVersion}`}</TableCell>
                  <TableCell sx={cellSx} scope="col">{`${text("diffTo")} ${toVersion}`}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.field} data-testid={`diff-row-${r.field}`}>
                    <TableCell sx={cellSx}>{r.field}</TableCell>
                    <TableCell sx={cellSx}>{r.from}</TableCell>
                    <TableCell sx={cellSx}>{r.to}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </Paper>
  );
}
